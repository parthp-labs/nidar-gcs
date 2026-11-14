import React, { useEffect, useRef } from 'react';
import useGcsStore from '../../hooks/useGcsStore.js';

/**
 * Toast — floating notification at bottom centre.
 * Reads from store.toast.
 */
export default function Toast() {
  const { toast } = useGcsStore();
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;
    if (toast.visible) {
      ref.current.classList.add('show');
    } else {
      ref.current.classList.remove('show');
    }
  }, [toast.visible, toast.msg]);

  return (
    <div className="toast" ref={ref} role="status" aria-live="polite">
      {toast.msg}
    </div>
  );
}
