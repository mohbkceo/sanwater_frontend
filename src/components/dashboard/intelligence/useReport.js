import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { updateRangeParams } from './routing';

export function useReport(loader, key) {
  const [state, setState] = useState({ key: null, data: null, loading: true, error: null });
  const loaderRef = useRef(loader);
  const requestRef = useRef(0);
  const controllerRef = useRef(null);
  loaderRef.current = loader;
  const load = useCallback(async (currentKey, clear = false) => {
    const request = ++requestRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState(current => ({
      key: currentKey,
      data: clear || current.key !== currentKey ? null : current.data,
      loading: true,
      error: null,
    }));
    try {
      const data = await loaderRef.current(controller.signal);
      if (request !== requestRef.current) return;
      setState({ key: currentKey, data, loading: false, error: null });
      return data;
    }
    catch (error) { if (request === requestRef.current) setState(current => ({ ...current, loading: false, error })); }
  }, []);
  useEffect(() => {
    if (key == null) return;
    load(key, true);
    return () => {
      requestRef.current += 1;
      controllerRef.current?.abort();
    };
  }, [load, key]);
  const visible = state.key === key ? state : { data: null, loading: key != null, error: null };
  return { ...visible, retry: () => key != null && load(key) };
}
export function useAnalyticsRange() {
  const [params, setParams] = useSearchParams();
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const setRange = (next) => setParams(current => updateRangeParams(current, next));
  return { from, to, setRange };
}
