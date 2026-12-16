import { IntakeLayout } from '../components/RecordWorkspace';
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

const PublicCallForm = () => {
  const { linkId } = useParams();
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
    fetchCategories();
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

  if (isValidating) {
    return (
      <div className="crm-public-page min-h-screen bg-canvas flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand mx-auto mb-3"></div>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Validating access link...</p>
        </div>
      </div>
    );
  }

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
            This share link is either invalid, has expired after its duration, or has already been used.
          </p>
          <div className="bg-canvas rounded-lg p-3 text-xs text-gray-500 border border-stroke">
            Please contact the team at Deep Infotech to request a new link.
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
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand block mb-1">DEEP INFOTECH CALLFLOW</span>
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
    <IntakeLayout brand={<div className="text-center mb-6">
          <div className="crm-panel inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white border border-stroke text-brand text-xs font-bold uppercase tracking-wider mb-3 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-brand"></span>
            Since 2003 • 20+ Years of Trust
          </div>
          <h2 className="text-2xl font-black text-charcoal tracking-tight">
            DEEP <span className="text-brand">INFOTECH</span>
          </h2>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-widest mt-0.5">Call Request Portal</p>
        </div>} intro={<div className="bg-charcoal p-6 text-white border-b-4 border-brand">
            <span className="text-[10px] font-bold text-brand uppercase tracking-widest block mb-1">Public Request Form</span>
            <h1 className="text-xl font-bold text-white">Submit a Service Call Request</h1>
            <p className="text-xs text-gray-300 mt-1">
              Please provide your details below to schedule an on-site service appointment.
            </p>
          </div>}><form onSubmit={handleSubmit} className="crm-structured-form p-6 sm:p-8 space-y-4"><fieldset className="crm-form-section"><legend><span>01</span>Contact details</legend><div className="crm-form-grid"><div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="field-publiccallform-7572" className="block text-xs font-medium text-gray-600 mb-1.5">
                  Customer / Firm Name <span className="text-brand">*</span>
                </label>
                <input  id="field-publiccallform-7572"
                  type="text"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleChange}
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all placeholder:text-gray-400"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label htmlFor="field-publiccallform-8319" className="block text-xs font-medium text-gray-600 mb-1.5">
                  Phone Number <span className="text-brand">*</span>
                </label>
                <input  id="field-publiccallform-8319"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all font-mono placeholder:text-gray-400"
                  placeholder="Enter 10-digit number"
                />
              </div>
            </div>
<div>
              <label htmlFor="field-publiccallform-9120" className="block text-xs font-medium text-gray-600 mb-1.5">
                Email Address <span className="text-gray-400 font-normal text-xs lowercase">(optional)</span>
              </label>
              <input  id="field-publiccallform-9120"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all placeholder:text-gray-400"
                placeholder="example@mail.com"
              />
            </div></div></fieldset>
<fieldset className="crm-form-section"><legend><span>02</span>Service details</legend><div className="crm-form-grid"><div>
              <label htmlFor="field-publiccallform-9805" className="block text-xs font-medium text-gray-600 mb-1.5">
                Service Category <span className="text-brand">*</span>
              </label>
              <select  id="field-publiccallform-9805"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
                className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all font-medium"
              >
                <option value="">Select equipment / service category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
<div>
              <label htmlFor="field-publiccallform-10718" className="block text-xs font-medium text-gray-600 mb-1.5">
                Complete Address <span className="text-brand">*</span>
              </label>
              <textarea  id="field-publiccallform-10718"
                name="address"
                value={formData.address}
                onChange={handleChange}
                required
                rows={3}
                className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all placeholder:text-gray-400"
                placeholder="Street address, building name, landmark, city"
              />
            </div>
<div>
              <label htmlFor="field-publiccallform-11464" className="block text-xs font-medium text-gray-600 mb-1.5">
                Problem Description <span className="text-brand">*</span>
              </label>
              <textarea  id="field-publiccallform-11464"
                name="problem"
                value={formData.problem}
                onChange={handleChange}
                required
                rows={4}
                className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all placeholder:text-gray-400"
                placeholder="Please describe the issue or service needed with as much detail as possible..."
              />
            </div></div></fieldset><div className="bg-brand-light/40 border border-brand/20 rounded-lg p-3.5">
              <div className="flex items-start gap-2.5">
                <svg className="w-4 h-4 text-brand mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <h4 className="font-bold text-charcoal text-xs uppercase tracking-wider mb-0.5">Important:</h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    This link is valid for a single submission. Verify your contact details before submitting to ensure our engineers can reach you.
                  </p>
                </div>
              </div>
            </div>
<button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-6 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-bold transition-all shadow-xs"
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Submitting Request...
                </span>
              ) : (
                'Submit Service Call Request'
              )}
            </button></form></IntakeLayout>
  );
};

export default PublicCallForm;