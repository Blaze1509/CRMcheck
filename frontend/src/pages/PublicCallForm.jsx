import PageSkeleton from '../components/LoadingSkeleton';
import useBrandingStore from '../store/brandingStore';
import { ActionButton, ActionForm } from '../components/AsyncAction';
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

const fieldClass = 'w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal placeholder:text-gray-400 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors';

const PublicCallForm = () => {
  const organisation = useBrandingStore(state => state.name);
  const { linkId } = useParams();
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [isValidating, setIsValidating] = useState(true);
  const [isValidLink, setIsValidLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [categories, setCategories] = useState([]);
  
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    problem: '',
    category: ''
  });

  useEffect(() => {
    validateLink();
    let active = true;
    fetchCategories().finally(() => { if (active) setLoadingCategories(false); });
    return () => { active = false; };
  }, [linkId]);

  const validateLink = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/share/${linkId}`);
      const data = await response.json();

      if (response.ok && data.success) {
        setIsValidLink(true);
      } else {
        setIsValidLink(false);
        toast.error(data.error || 'Invalid or expired link');
      }
    } catch (error) {
      console.error('Link validation error:', error);
      setIsValidLink(false);
      toast.error('Failed to validate link');
    } finally {
      setIsValidating(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/categories`);
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.customerName || !formData.phone || !formData.address || !formData.problem || !formData.category) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/share/${linkId}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setIsSubmitted(true);
        toast.success('Call submitted successfully!');
      } else {
        toast.error(data.error || 'Failed to submit call');
      }
    } catch (error) {
      console.error('Submit call error:', error);
      toast.error('Failed to submit call');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  if (isValidating || (isValidLink && loadingCategories)) return <PageSkeleton pathname="/share/request" />;

  if (!isValidLink) {
    return (
      <div className="crm-public-page min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="crm-panel bg-white rounded-lg shadow-xl border border-stroke p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 bg-brand-light text-brand rounded-lg flex items-center justify-center mx-auto mb-4 border border-brand/20">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-charcoal mb-2">Invalid or Expired Link</h1>
          <p className="text-sm text-gray-600 mb-4 leading-relaxed">
            This share link is either invalid, has expired after 24 hours, or has already been used.
          </p>
          <div className="bg-canvas rounded-lg p-3 text-xs text-gray-500 border border-stroke">
            Please contact the team at {organisation} to request a new link.
          </div>
        </div>
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="crm-public-page min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="crm-panel bg-white rounded-lg shadow-xl border border-stroke p-8 max-w-md w-full text-center animate-in fade-in duration-150">
          <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center mx-auto mb-4 border border-emerald-200">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-charcoal mb-2">Request Submitted Successfully!</h1>
          <p className="text-sm text-gray-600 mb-4 leading-relaxed">
            Your service call request has been recorded in our dispatch system. An engineer will attend to your request promptly.
          </p>
          <p className="text-xs text-gray-400">
            This secure one-time link has now been deactivated.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="crm-public-page min-h-screen bg-canvas py-8 sm:py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-5 px-1">
          <p className="text-lg font-bold text-charcoal">Deep <span className="text-brand">Infotech</span></p>
          <p className="text-xs text-charcoal-muted">Since 2003 • 20+ Years of Trust</p>
        </div>

        <main className="crm-panel bg-white rounded-lg border border-stroke overflow-hidden">
          <header className="bg-charcoal-dark px-6 py-6 sm:px-8">
            <h1 className="text-2xl font-bold text-white">Submit a Call Request</h1>
            <p className="text-sm text-slate-200 mt-1">Please fill out the form below to submit your call request.</p>
          </header>

          <ActionForm onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="call-customer-name" className="block text-sm font-medium text-charcoal mb-1.5">Customer Name <span className="text-red-600">*</span></label>
              <input id="call-customer-name" type="text" name="customerName" value={formData.customerName} onChange={handleChange} required autoComplete="name" placeholder="Enter customer name" className={fieldClass} />
            </div>
            <div>
              <label htmlFor="call-phone" className="block text-sm font-medium text-charcoal mb-1.5">Phone Number <span className="text-red-600">*</span></label>
              <input id="call-phone" type="tel" name="phone" value={formData.phone} onChange={handleChange} required autoComplete="tel" placeholder="Enter phone number" className={fieldClass} />
            </div>
            </div>

            <div>
              <label htmlFor="call-email" className="block text-sm font-medium text-charcoal mb-1.5">Email Address</label>
              <input id="call-email" type="email" name="email" value={formData.email} onChange={handleChange} autoComplete="email" placeholder="Enter email address (optional)" className={fieldClass} />
            </div>

            <div>
              <label htmlFor="call-address" className="block text-sm font-medium text-charcoal mb-1.5">Address <span className="text-red-600">*</span></label>
              <textarea id="call-address" name="address" value={formData.address} onChange={handleChange} required rows={3} placeholder="Enter complete address" className={fieldClass} />
            </div>

            <div>
              <label htmlFor="call-category" className="block text-sm font-medium text-charcoal mb-1.5">Category <span className="text-red-600">*</span></label>
              <select id="call-category" name="category" value={formData.category} onChange={handleChange} required className={fieldClass}>
                <option value="">Select a category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="call-problem" className="block text-sm font-medium text-charcoal mb-1.5">Problem Description <span className="text-red-600">*</span></label>
              <textarea id="call-problem" name="problem" value={formData.problem} onChange={handleChange} required rows={4} placeholder="Describe the problem in detail" className={fieldClass} />
            </div>

            <div className="flex gap-3 bg-brand-light border border-brand/20 rounded-lg p-4 text-sm">
              <svg className="w-5 h-5 mt-0.5 flex-shrink-0 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-semibold text-charcoal mb-0.5">Important:</p>
                <p className="text-charcoal-muted">This form can only be submitted once. Please ensure all information is correct before submitting.</p>
              </div>
            </div>

            <ActionButton
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-6 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-60 text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Call Request'}
            </ActionButton>
          </ActionForm>
        </main>
      </div>
    </div>
  );
};

export default PublicCallForm;
