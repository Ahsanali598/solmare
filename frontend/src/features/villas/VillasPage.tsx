import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import type { Villa } from '../../api/types';
import { Photo } from '../../components/Photo';
import { useTilt } from '../../components/useTilt';
import { Button, ButtonLink, Empty, LoadError, Loading, PageHead, TextField, ui } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { euros } from '../../lib/money';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';
import styles from './villas.module.css';

export function VillasPage() {
  const user = useUser();
  const [search, setSearch] = useState('');
  const villas = useLoad(useCallback(() => api.getVillas(), []));
  const found = villas.data?.filter((v) => `${v.name} ${v.place} ${v.amenities.join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <PageHead title="Villas" lead={villas.data && `${villas.data.length} homes in our care.`}>
        <ButtonLink to="/villas/availability">Find a free villa</ButtonLink>
        {can(user, 'villas.edit') && <ButtonLink tone="primary" to="/villas/new">Add villa</ButtonLink>}
      </PageHead>
      <div className={ui.filters}>
        <TextField label="Search" type="search" className={ui.search} placeholder="Name, place or amenity" value={search} onChange={setSearch} />
      </div>
      {villas.failed ? <LoadError what="the villas" onRetry={villas.reload} /> : !found ? <Loading what="villas" />
        : found.length === 0 ? <Empty title="No villas match"><p>Try a place such as Umbria, or an amenity such as Pool.</p>{search && <Button onClick={() => setSearch('')}>Clear search</Button>}</Empty>
        : <VillaGrid villas={found} />}
    </>
  );
}

export function VillaGrid({ villas, linkTo = (v) => `/villas/${v.id}` }: { villas: Villa[]; linkTo?: (villa: Villa) => string }) {
  return <ul className={styles.grid}>{villas.map((v) => <VillaCard key={v.id} villa={v} to={linkTo(v)} />)}</ul>;
}

function VillaCard({ villa, to }: { villa: Villa; to: string }) {
  const tilt = useTilt<HTMLLIElement>();
  return (
    <li className={styles.card} {...tilt}>
      <div className={styles.frame}><Photo name={villa.photo} alt="" sizes="(min-width: 1000px) 32vw, (min-width: 660px) 48vw, 100vw" /></div>
      <div className={styles.words}>
        <h2><Link to={to}>{villa.name}</Link></h2>
        <p>{villa.place}</p>
        <p className={styles.facts}><span>Sleeps {villa.maxGuests}</span><span>{euros(villa.nightlyCents)} a night</span></p>
      </div>
    </li>
  );
}
