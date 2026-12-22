import { createContext, useContext, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const FormPending = createContext(null);

function useAction() {
  const active = useRef(false);
  const [pending, setPending] = useState(null);

  function run(handler, event, owner) {
    if (active.current) {
      event.preventDefault();
      return;
    }
    const work = handler?.(event);
    if (typeof work?.then !== 'function') return;

    active.current = true;
    setPending({ owner });
    const finish = () => {
      active.current = false;
      setPending(null);
    };
    Promise.resolve(work).then(finish, () => {
      finish();
      toast.error('Could not complete the action. Try again.');
    });
  }

  return { pending, run };
}

export function BusyIndicator() {
  return <span className="crm-action-spinner" aria-hidden="true" />;
}

export function ActionButton({ children, onClick, disabled, busy = false, showIndicator = true, type, ...props }) {
  const action = useAction();
  const formPending = useContext(FormPending);
  const element = useRef(null);
  const submitsForm = type !== 'button' && type !== 'reset';
  const isPending = Boolean(busy || action.pending || (submitsForm && formPending && (!formPending.owner || formPending.owner === element.current)));
  return (
    <button {...props} ref={element} type={type} disabled={disabled || isPending} aria-busy={isPending || undefined}
      onClick={onClick && (event => action.run(onClick, event, event.currentTarget))}>
      {isPending && showIndicator && <BusyIndicator />}{children}
    </button>
  );
}

export function ActionForm({ children, onSubmit, ...props }) {
  const action = useAction();
  return (
    <FormPending.Provider value={action.pending}>
      <form {...props} onSubmit={event => action.run(onSubmit, event, event.nativeEvent.submitter)}>
        {children}
      </form>
    </FormPending.Provider>
  );
}
