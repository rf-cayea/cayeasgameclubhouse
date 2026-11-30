import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { PlayerAvatar } from './PlayerProfileCard';
import { StorePurchaseControls } from './StorePurchaseControls';
import { useClubhouse } from '@/lib/clubhouse';
import { COLLECTIBLE_PROFILE_ART } from '@/lib/profile-art';
import '@/styles/profile-art.css';

export function ProfileArtStore() {
  const { user, wallet } = useClubhouse();
  const [kind, setKind] = useState<'emblems' | 'portraits'>('emblems');
  return <section className="profile-art-store">
    <p>Collect emblems and fine-art avatars with earned CH Cash. Choose artwork you own, free avatars, or classic emblems when you edit your player card.</p>
    <Link className="btn-ghost-gold" to="/profile">Open my player profile</Link>
    <div className="profile-art-tabs" role="group" aria-label="Profile artwork collection">
      <button className="btn-ghost-gold" aria-pressed={kind === 'emblems'} onClick={() => setKind('emblems')}>Emblems</button>
      <button className="btn-ghost-gold" aria-pressed={kind === 'portraits'} onClick={() => setKind('portraits')}>Fine-art avatars</button>
    </div>
    <div className="profile-art-grid">
      {COLLECTIBLE_PROFILE_ART.filter(art => art.kind === kind).map(art =>
        <article key={art.id} className="card-hub">
          <PlayerAvatar avatar={art.id} large/>
          <h3>{art.name}</h3>
          <StorePurchaseControls itemId={art.id} userId={user?.id ?? null} wallet={wallet}/>
        </article>,
      )}
    </div>
  </section>;
}
