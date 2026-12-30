import { Photo } from '../../components/Photo';
import { PageHead } from '../../components/ui';
import { credits } from './credits';
import styles from './CreditsPage.module.css';

export function CreditsPage() {
  return (
    <>
      <PageHead title="Photo credits" lead="Photographs are used under the free Unsplash License. The villas in this app are invented." />
      <ul className={styles.grid}>
        {credits.map((credit) => (
          <li key={credit.id}>
            <Photo name={credit.photo} alt="" sizes="(min-width: 900px) 30vw, 100vw" />
            <a href={`https://unsplash.com/photos/${credit.id}`} target="_blank" rel="noreferrer">{credit.title}</a>
            <span>{credit.by}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
