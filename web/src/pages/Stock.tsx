import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';

export default function Stock() {
  const materials = useLiveQuery(() => db.materials.toArray(), []);

  return (
    <div>
      <h2>Stock</h2>
      <ul>
        {materials?.map((m) => (
          <li key={m.id}>{m.name}</li>
        ))}
      </ul>
    </div>
  );
}