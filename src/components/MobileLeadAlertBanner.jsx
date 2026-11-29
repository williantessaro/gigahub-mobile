import React, { useState, useEffect, useRef } from 'react';

function playMobileChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.1, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.23);
    });
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch (_) {}
}

export default function MobileLeadAlertBanner({ user, onNavigate }) {
  const [alertItem, setAlertItem] = useState(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef(new Set());

  useEffect(() => {
    if (!user) return;
    try {
      const saved = localStorage.getItem('gigamobile_seen_lead_notifs');
      if (saved) seenIdsRef.current = new Set(JSON.parse(saved));
    } catch (_) {}

    const pollLeads = async () => {
      try {
        const token = localStorage.getItem('crm-token') || localStorage.getItem('portal_token') || localStorage.getItem('token');
        if (!token) return;
        const res = await fetch('/backend/api/notifications/leads?limit=15', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!Array.isArray(data)) return;

        if (!initializedRef.current) {
          initializedRef.current = true;
          if (seenIdsRef.current.size === 0) {
            data.forEach(item => seenIdsRef.current.add(item.id));
            localStorage.setItem('gigamobile_seen_lead_notifs', JSON.stringify([...seenIdsRef.current].slice(-50)));
          }
          return;
        }

        const unseen = data.filter(item => !seenIdsRef.current.has(item.id));
        if (unseen.length > 0) {
          const newest = unseen[0];
          unseen.forEach(item => seenIdsRef.current.add(item.id));
          localStorage.setItem('gigamobile_seen_lead_notifs', JSON.stringify([...seenIdsRef.current].slice(-50)));

          setAlertItem(newest);
          playMobileChime();

          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const title = newest.event_name === 'lead.call_requested'
              ? `📞 ${newest.callLabel || 'Pedido de Ligação'} — ${newest.nome}`
              : `🔔 Novo Lead no /chat: ${newest.nome}`;
            new Notification(title, {
              body: [newest.whatsapp, newest.nome_loja].filter(Boolean).join(' • ')
            });
          }

          setTimeout(() => {
            setAlertItem(prev => (prev?.id === newest.id ? null : prev));
          }, 9000);
        }
      } catch (_) {}
    };

    pollLeads();
    const interval = setInterval(pollLeads, 10000);
    return () => clearInterval(interval);
  }, [user]);

  if (!alertItem) return null;

  return (
    <div style={{
      position: 'fixed',
      top: '12px',
      left: '12px',
      right: '12px',
      zIndex: 99998,
      background: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
      border: '1px solid rgba(37, 211, 102, 0.7)',
      borderRadius: '16px',
      padding: '12px 14px',
      boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
      color: '#fff',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.88rem', color: '#4ade80' }}>
          {alertItem.event_name === 'lead.call_requested'
            ? `📞 ${alertItem.callLabel || 'Pedido de Ligação'}!`
            : '🔔 Novo Lead entrando no /chat!'}
        </strong>
        <button
          type="button"
          onClick={() => setAlertItem(null)}
          style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1rem', cursor: 'pointer' }}
        >✕</button>
      </div>
      <div style={{ fontSize: '0.82rem', color: '#e2e8f0' }}>
        <strong>{alertItem.nome}</strong> • {alertItem.whatsapp}
        {alertItem.nome_loja ? ` (${alertItem.nome_loja})` : ''}
      </div>
      <button
        type="button"
        onClick={() => {
          setAlertItem(null);
          onNavigate?.('gigacrm');
        }}
        style={{
          marginTop: '2px',
          padding: '9px 12px',
          borderRadius: '10px',
          border: 'none',
          background: '#25d366',
          color: '#052e16',
          fontWeight: '800',
          fontSize: '0.8rem',
          cursor: 'pointer'
        }}
      >
        Ver Lead no Funil →
      </button>
    </div>
  );
}
