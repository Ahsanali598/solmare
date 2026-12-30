import { useCallback } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import type { Villa } from '../../api/types';
import { DataTable, Empty, LoadError, Loading, PageHead, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { MapView } from './MapView';
import styles from './villas.module.css';

const columns: Column<Villa>[] = [
  { label: 'Villa', cell: (v) => <Link to={`/villas/${v.id}`}>{v.name}</Link> },
  { label: 'Address', cell: (v) => v.address },
  { label: 'Position', cell: (v) => `${v.latitude.toFixed(3)}, ${v.longitude.toFixed(3)}` },
];

export function VillaMapPage() {
  const villas = useLoad(useCallback(() => api.getVillas(), []));
  return (
    <>
      <PageHead title="Villa map" lead="Where each villa is. Sample positions are approximate." />
      {villas.failed ? <LoadError what="the map" onRetry={villas.reload} /> : !villas.data ? <Loading what="the map" />
        : villas.data.length === 0 ? <Empty title="No villas yet" />
        : <div className={styles.mapPage}><MapView villas={villas.data} large /><DataTable caption="Villa locations" columns={columns} rows={villas.data} /></div>}
    </>
  );
}
