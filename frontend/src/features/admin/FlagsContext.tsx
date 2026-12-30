import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { api } from '../../api';
import type { Flag, FlagKey } from '../../api/types';
import { useLoad } from '../../components/useLoad';

interface Flags { list: Flag[] | null; isOn: (key: FlagKey) => boolean; update: (flags: Flag[]) => void }
const FlagsContext = createContext<Flags>({ list: null, isOn: () => true, update: () => {} });

export function FlagsProvider({ children }: { children: ReactNode }) {
  const { data, setData } = useLoad(useCallback(() => api.getFlags(), []));
  const flags = useMemo<Flags>(() => ({
    list: data,
    // Until the list arrives everything counts as on, so links do not flicker in and out.
    isOn: (key) => data?.find((f) => f.key === key)?.on ?? true,
    update: setData,
  }), [data, setData]);
  return <FlagsContext value={flags}>{children}</FlagsContext>;
}
export const useFlags = () => useContext(FlagsContext);
