import { useState } from 'react';
import { isCustomRole } from '../store/permissionsStore';
import { initials, SalesIcon } from '../utils/salesUi';

const number = new Intl.NumberFormat('en-IN');
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const builtInRoles = ['ACCOUNTANT', 'ADMIN', 'COMPANY_BASED_ACCESS', 'COMPANY_PAYROLL', 'ENGINEER', 'HOST', 'SALES_ADMIN', 'SALES_EXECUTIVE', 'TALLY_CALLER'];

export default function TeamDirectory({ users, customRoles, onEdit, onRemove, pendingRemovals }) {
  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const customNames = new Map(customRoles.map(role => [role.id, role.name]));
  const roleLabel = role => customNames.get(role) || (isCustomRole(role?.toLowerCase())
    ? 'Custom role'
    : role?.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) || 'No role');
  const roleCounts = new Map([...builtInRoles, ...customNames.keys()].map(role => [role, 0]));
  for (const { role } of users) {
    if (role) roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);
  }
  const roles = [...roleCounts].sort(([a], [b]) => roleLabel(a).localeCompare(roleLabel(b)));
  const rolesInUse = roles.filter(([, count]) => count > 0).length;
  const roleFilter = roleCounts.has(selectedRole) ? selectedRole : '';
  const query = search.trim().toLowerCase();
  const matches = users.filter(user => (!roleFilter || user.role === roleFilter)
    && [user.username, user.email, user.phone].some(value => String(value ?? '').toLowerCase().includes(query)));

  return <>
    <section className="team-role-summary" aria-labelledby="team-role-summary-title">
      <h2 id="team-role-summary-title">Members by role</h2>
      <dl>
        {roles.map(([role, count]) => <div key={role}>
          <dt>{roleLabel(role)}</dt><dd>{number.format(count)}</dd>
        </div>)}
      </dl>
    </section>
    <section className="team-directory" aria-label="Team directory">
      <header className="team-directory-head">
        <h2>Team directory</h2>
        <dl>
          <div><dt>Members</dt><dd>{number.format(users.length)}</dd></div>
          <div><dt>Roles in use</dt><dd>{number.format(rolesInUse)}</dd></div>
        </dl>
      </header>
      <div className="team-directory-tools">
        <label className="team-directory-search">
          <span className="sr-only">Search team members</span>
          <SalesIcon name="search" />
          <input type="search" placeholder="Search name, email, or phone" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <select className="team-directory-role-filter" aria-label="Filter by role" value={roleFilter} onChange={event => setSelectedRole(event.target.value)}>
          <option value="">All roles</option>
          {roles.map(([role]) => <option key={role} value={role}>{roleLabel(role)}</option>)}
        </select>
        {(search || roleFilter) && <button type="button" className="team-directory-reset" onClick={() => { setSearch(''); setSelectedRole(''); }}>Clear filters</button>}
        <p className="team-directory-results" role="status">{(query || roleFilter) &&
          `${number.format(matches.length)} of ${number.format(users.length)} members`}</p>
      </div>
      {matches.length ? <>
        <div className="team-directory-columns" aria-hidden="true">
          <span>Member</span><span>Contact</span><span>Role</span><span>Joined</span><span>Actions</span>
        </div>
        <ul className="team-directory-list" role="list">
          {matches.map(member => {
            const joined = member.createdAt ? new Date(member.createdAt) : null;
            const isPending = pendingRemovals[member.id];
            const elevated = member.role === 'HOST' || member.role === 'ADMIN';
            return <li className="team-directory-row" key={member.id}>
              <div className="team-directory-member">
                <span className="team-directory-avatar" aria-hidden="true">{initials(member.username)}</span>
                <strong>{member.username}</strong>
              </div>
              <div className="team-directory-contact">
                {member.email && <a href={`mailto:${member.email}`}>{member.email}</a>}
                {member.phone && <a href={`tel:${member.phone}`}>{member.phone}</a>}
                {!member.email && !member.phone && <span>No contact details</span>}
              </div>
              <div className="team-directory-role">
                <span className={`team-directory-role-badge${elevated ? ' is-elevated' : ''}`}>{roleLabel(member.role)}</span>
                {member.role === 'COMPANY_BASED_ACCESS' && member.brandName && <small>{member.brandName}</small>}
              </div>
              <div className="team-directory-date">
                <span className="sr-only">Joined </span>
                {joined && Number.isFinite(joined.getTime()) ? <time dateTime={member.createdAt}>{date.format(joined)}</time> : 'Date unavailable'}
              </div>
              <div className="team-directory-actions">
                <button type="button" aria-label={`Edit ${member.username}`} onClick={() => onEdit(member)}>Edit</button>
                <button type="button" aria-label={isPending ? `Removal pending for ${member.username}` : `Remove ${member.username}`}
                  onClick={() => onRemove(member)} disabled={isPending}>{isPending ? 'Pending…' : 'Remove'}</button>
              </div>
            </li>;
          })}
        </ul>
      </> : <p className="team-directory-empty">{users.length ? 'No members match your filters.' : 'No team members yet.'}</p>}
    </section>
  </>;
}
