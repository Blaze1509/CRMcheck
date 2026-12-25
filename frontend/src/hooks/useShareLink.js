import { apiUrl } from '../utils/orgScope';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import { copyText } from '../utils/clipboard';

async function requestLink(path, token) {
  const response = await fetch(`${apiUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to generate share link');
  return data.shareUrl;
}

/**
 * One-time share links for the share dialogs. The next link is requested as soon as the dialog opens (the server
 * stores nothing until a link is used), so Generate can show and copy it without waiting.
 */
export default function useShareLink(path) {
  const token = useAuthStore(state => state.token);
  const [shareUrl, setShareUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const next = useRef(null);

  const prepare = useCallback(() => {
    const link = { url: '', failed: false };
    link.promise = requestLink(path, token);
    link.promise.then(url => { link.url = url; }, () => { link.failed = true; });
    next.current = link;
    return link;
  }, [path, token]);

  useEffect(() => { if (!next.current) prepare(); }, [prepare]);

  const generate = async () => {
    if (isGenerating) return;
    const link = next.current && !next.current.failed ? next.current : prepare();
    next.current = null;
    setIsGenerating(true);
    const copying = copyText(link.url || link.promise); // must start inside the click
    try {
      setShareUrl(await link.promise);
      setIsGenerating(false);
      toast.success(await copying ? 'Link generated and copied successfully' : 'Link generated. Press the copy button to copy it');
    } catch (error) {
      console.error('Generate share link error:', error);
      toast.error(error.message || 'Failed to generate share link');
      setIsGenerating(false);
    }
  };

  const copy = async () => {
    if (await copyText(shareUrl)) toast.success('Link copied to clipboard!');
    else toast.error('Could not copy. Select the link and copy it manually');
  };

  const reset = () => {
    setShareUrl('');
    if (!next.current) prepare();
  };

  return { shareUrl, isGenerating, generate, copy, reset };
}
