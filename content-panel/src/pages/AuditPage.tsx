import { useEffect, useState } from 'react';
import { api } from '../api/client';

interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
  createdAt: string;
}

export function AuditPage() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ items: AuditEntry[] }>('/audit').then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <h2>Denetim Kaydı</h2>
      {error && <div className="error-box">{error}</div>}
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Aktör</th>
              <th>İşlem</th>
              <th>Nesne</th>
              <th>Ayrıntı</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td className="small">{a.createdAt}</td>
                <td className="mono">{a.actor}</td>
                <td>{a.action}</td>
                <td>
                  {a.entityType} <span className="mono">{a.entityId}</span>
                </td>
                <td className="small">{a.detail}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">Kayıt yok.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
