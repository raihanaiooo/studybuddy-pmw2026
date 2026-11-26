import { useState } from 'react';
import { Field, FormDialog } from './FormBits';
import { insertOrderRow, type TutorChoice } from '../../lib/api/orderAdmin';
import { orderSaveMessage, validateMoney } from '../../lib/orderInput';
import { todayWib } from '../../lib/orderView';

interface Props {
  type: 'payment' | 'adjustment';
  orderId: string;
  /** Nominal awal untuk pembayaran (sisa tagihan). */
  suggested: string;
  tutors: TutorChoice[];
  onClose: () => void;
  onSaved: () => void;
}

export function MoneyModal({ type, orderId, suggested, tutors, onClose, onSaved }: Props) {
  const payment = type === 'payment';
  const [amount, setAmount] = useState(payment ? suggested : '');
  const [paidAt, setPaidAt] = useState(() => todayWib());
  const [method, setMethod] = useState('transfer');
  const [kind, setKind] = useState('extend');
  const [tutorId, setTutorId] = useState('');
  const [note, setNote] = useState('');
  const [amountError, setAmountError] = useState<string>();
  const [tutorError, setTutorError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const needsTutor = kind === 'bonus_tutor' || kind === 'potongan';

  async function submit() {
    const money = validateMoney(amount);
    setAmountError(money.error);
    const missingTutor = !payment && needsTutor && !tutorId ? 'Pilih tutor.' : undefined;
    setTutorError(missingTutor);
    if (money.error || missingTutor) return;
    setSaving(true);
    setError(null);
    try {
      const base = { order_id: orderId, amount: money.amount, note: note.trim() || null };
      if (payment) await insertOrderRow('order_payments', { ...base, paid_at: paidAt, method });
      else await insertOrderRow('order_adjustments', { ...base, kind, tutor_id: kind === 'refund' ? null : tutorId || null });
      onSaved();
    } catch (e) {
      setError(orderSaveMessage(e as { code?: string; message?: string }));
      setSaving(false);
    }
  }

  return (
    <FormDialog title={payment ? 'Catat Pembayaran' : 'Tambah Penyesuaian'} error={error} saving={saving} onClose={onClose} onSubmit={submit}>
      {!payment && (
        <>
          <Field label="Jenis">
            <select className="inp" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="extend">Extend: tambah pendapatan, dibagi dengan tutor</option>
              <option value="bonus_tutor">Bonus tutor: seluruhnya untuk tutor</option>
              <option value="potongan">Potongan: mengurangi hak tutor</option>
              <option value="refund">Refund: hanya dicatat</option>
            </select>
          </Field>
          {kind !== 'refund' && (
            <Field label={needsTutor ? 'Tutor *' : 'Tutor'} error={tutorError} hint={needsTutor ? undefined : 'Tanpa tutor, seluruh extend masuk tim inti.'}>
              <select className="inp" value={tutorId} onChange={(e) => setTutorId(e.target.value)}>
                <option value="">Pilih tutor</option>
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>{t.full_name}</option>
                ))}
              </select>
            </Field>
          )}
        </>
      )}
      <Field label="Nominal (Rp) *" error={amountError}>
        <input className="inp" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="50.000" />
      </Field>
      {payment && (
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Tanggal bayar">
            <input className="inp" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          </Field>
          <Field label="Cara bayar">
            <select className="inp" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="transfer">Transfer</option>
              <option value="qris">QRIS</option>
              <option value="tunai">Tunai</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </Field>
        </div>
      )}
      <Field label="Catatan">
        <input className="inp" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </FormDialog>
  );
}
