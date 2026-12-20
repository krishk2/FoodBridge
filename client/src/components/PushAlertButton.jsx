import React, { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { get, post, del } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

export default function PushAlertButton() {
  const toast = useToast();
  const [config, setConfig] = useState({ enabled: false, publicKey: '' });
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const supported =
    typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

  useEffect(() => {
    if (!supported) return;
    get('/push/config')
      .then((res) => setConfig(res))
      .catch(() => {});

    navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      setSubscribed(Boolean(sub));
    });
  }, [supported]);

  if (!supported || !config.enabled) return null;

  async function toggle() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await del('/push/unsubscribe', { endpoint: existing.endpoint });
        await existing.unsubscribe();
        setSubscribed(false);
        toast('Browser pickup alerts turned off.');
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          toast('Notification permission denied in browser.');
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.publicKey),
        });
        await post('/push/subscribe', sub.toJSON());
        setSubscribed(true);
        toast('Urgent pickup alerts enabled!');
      }
    } catch (err) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={`btn small ${subscribed ? 'secondary' : ''}`}
      disabled={busy}
      onClick={toggle}
    >
      {subscribed ? <BellOff size={15} /> : <Bell size={15} />}
      {subscribed ? 'Alerts On' : 'Enable Push Alerts'}
    </button>
  );
}
