import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { websocketUrl } from './api';

export type SocketStatus = 'connecting' | 'live' | 'offline';

export function useLiveSocket(): SocketStatus {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const reconnectRef = useRef<number | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus('offline');
      return;
    }
    let socket: WebSocket | null = null;
    let pingTimer: number | null = null;
    let closed = false;

    const invalidateLiveData = () => {
      ['trips', 'trip', 'traffic-alerts', 'traffic-overview', 'admin-overview', 'ambulances', 'hospitals', 'staff', 'notifications'].forEach(
        (key) => {
          queryClient.invalidateQueries({ queryKey: [key] });
        },
      );
    };

    const connect = () => {
      if (closed) return;
      setStatus('connecting');
      socket = new WebSocket(websocketUrl(token));

      socket.onopen = () => {
        setStatus('live');
        pingTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) socket.send('ping');
        }, 25000);
      };

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as { type: string; data?: Record<string, unknown> };
          if (message.type === 'connected' || message.type === 'pong') return;
          invalidateLiveData();
          if (message.type === 'trip.started') {
            pushToast(`New emergency ${message.data?.trip_code || ''} activated.`, 'warning');
          }
          if (message.type === 'trip.completed') {
            pushToast('Emergency closed and patient handover updated.', 'success');
          }
        } catch {
          // Ignore malformed socket messages.
        }
      };

      socket.onerror = () => {
        setStatus('offline');
      };

      socket.onclose = () => {
        if (pingTimer) window.clearInterval(pingTimer);
        if (closed) return;
        setStatus('offline');
        reconnectRef.current = window.setTimeout(connect, 4500);
      };
    };

    connect();

    return () => {
      closed = true;
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectRef.current) window.clearTimeout(reconnectRef.current);
      socket?.close();
    };
  }, [token, queryClient, pushToast]);

  return status;
}
