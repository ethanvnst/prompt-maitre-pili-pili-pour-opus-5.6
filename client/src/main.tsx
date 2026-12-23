import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { estTable, useAmbiance, useSalon } from './salon.ts';
import { jouerSon, reveillerSon } from './sons.ts';
import { Table } from './table/Table.tsx';
import { Telephone } from './telephone/Telephone.tsx';
import { garderEveille } from './veille.ts';
import './style.css';

if (estTable) document.documentElement.classList.add('grand-ecran');
let dernierEvenement = -1;

function Application() {
  const { vue, connecte, message } = useSalon();
  useAmbiance(vue?.config.mode);

  useEffect(() => {
    const reveil = () => { reveillerSon(); void garderEveille(); };
    window.addEventListener('pointerdown', reveil);
    window.addEventListener('click', reveil);
    return () => { window.removeEventListener('pointerdown', reveil); window.removeEventListener('click', reveil); };
  }, []);

  // Les bruitages de table viennent du grand écran ; les téléphones ne sonnent que pour leur propriétaire.
  const dernier = vue?.evenements[vue.evenements.length - 1];
  useEffect(() => {
    if (!dernier) { dernierEvenement = -1; return; }
    if (estTable && dernierEvenement >= 0 && dernier.id > dernierEvenement) jouerSon(dernier.type);
    dernierEvenement = dernier.id;
  }, [dernier?.id]);

  return (
    <MotionConfig reducedMotion="user">
      {estTable ? <Table /> : <Telephone />}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[60] flex justify-center px-4" role="status" aria-live="polite">
        <AnimatePresence>
          {(!connecte && vue) || message ? (
            <motion.div key={message?.n ?? 'connexion'} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }}
              className="etiquette px-4 py-2.5 text-center font-bold">
              {message?.texte ?? 'Connexion perdue, je me reconnecte…'}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

createRoot(document.getElementById('racine')!).render(<Application />);
