import { useEffect, useState } from 'react';
import { file, library, sample } from './social.js';

const stills = ['street', 'live-show', 'duet', 'studio-take', 'night-drive', 'karaoke', 'receipt', 'rooftop-dawn', 'kitchen', 'train', 'whisper', 'unsent-message'].map(name => '/media/footage/' + name + '.jpg');

export function Backdrop() {
  const [images, setImages] = useState(stills);
  useEffect(() => {
    let active = true;
    library().then(posts => {
      if (!active || !posts.length) return;
      const unique = new Map(sample(posts).map(post => [post.handle, file(post)]));
      setImages([...unique.values(), ...stills].slice(0, 12));
    });
    return () => { active = false; };
  }, []);
  return (
    <div className="campaign-backdrop" aria-hidden="true">
      {[0, 1].map(row => {
        const strip = images.filter((_, i) => i % 2 === row);
        return <div key={row}>{[...strip, ...strip].map((src, i) =>
          <img key={i} src={src} alt="" decoding="async" draggable={false} />
        )}</div>;
      })}
    </div>
  );
}
