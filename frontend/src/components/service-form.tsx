import { useState } from 'react';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { TextField } from '@/components/text-field';
import { parseWholeNumber, toDateString } from '@/format';
import type { ServiceDetails, ServiceRecord } from '@/vehicles';

type Props = {
  /** The service to edit. Leave out to add a new one. */
  service?: ServiceRecord;
  onSave: (details: ServiceDetails) => Promise<void>;
  onDelete?: () => void;
};

export function ServiceForm({ service, onSave, onDelete }: Props) {
  const [date, setDate] = useState(() => service?.service_date ?? toDateString(new Date()));
  const [km, setKm] = useState(service?.km.toString() ?? '');
  const [workDone, setWorkDone] = useState(service?.work_done ?? '');
  const [workshop, setWorkshop] = useState(service?.workshop ?? '');
  const [cost, setCost] = useState(service?.cost?.toString() ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    const kmValue = parseWholeNumber(km);
    const costValue = cost.trim() ? parseWholeNumber(cost) : null;

    const found: Record<string, string> = {};
    if (kmValue === null || kmValue > 2_000_000) found.km = 'Enter the km at this service.';
    if (!workDone.trim()) found.workDone = 'Enter what was done.';
    if (cost.trim() && (costValue === null || costValue > 100_000_000)) {
      found.cost = 'Enter whole rupees, such as 2500.';
    }
    setErrors(found);
    setError(undefined);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSave({
        service_date: date,
        km: kmValue!,
        work_done: workDone.trim(),
        workshop: workshop.trim() || null,
        cost: costValue,
      });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormScroll>
      <DateField label="Service date" value={date} onChange={setDate} />
      <TextField
        label="Km at service"
        value={km}
        onChangeText={setKm}
        keyboardType="number-pad"
        error={errors.km}
      />
      <TextField
        label="Work done"
        value={workDone}
        onChangeText={setWorkDone}
        placeholder="Oil change, chain cleaned"
        multiline
        maxLength={1000}
        error={errors.workDone}
      />
      <TextField
        label="Workshop (optional)"
        value={workshop}
        onChangeText={setWorkshop}
        maxLength={100}
      />
      <TextField
        label="Cost in ₹ (optional)"
        value={cost}
        onChangeText={setCost}
        keyboardType="number-pad"
        error={errors.cost}
      />
      <ErrorText>{error}</ErrorText>
      <Button title={service ? 'Save' : 'Add service'} onPress={submit} loading={saving} />
      {onDelete && <Button title="Delete service" variant="danger" onPress={onDelete} />}
    </FormScroll>
  );
}
