'use client';

import { useCallback, useEffect, useState } from 'react';
import { getMessage, request } from '@/lib/api';
import { safeArray } from '@/lib/pos/format';
import { EmptyInline } from '../ui';

export function useListResource<T>(path: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setRows(safeArray<T>(await request<unknown>(path)));
      setError('');
    } catch (reason) {
      setError(getMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);
  return { rows, setRows, loading, error, setError, refresh };
}

export function ResourceStatus({ loading, error, empty, onRetry }: {
  loading: boolean;
  error: string;
  empty: { title: string; body: string };
  onRetry: () => void;
}) {
  if (loading) return <div className="loading-state" aria-live="polite">Loading records…</div>;
  if (error) return <div className="resource-error" role="alert"><span>{error}</span><button className="secondary-button" onClick={onRetry} type="button">Try again</button></div>;
  return <EmptyInline title={empty.title} body={empty.body} />;
}

export function ErrorNotice({ error }: { error: string }) {
  return error ? <div className="resource-error" role="alert">{error}</div> : null;
}
