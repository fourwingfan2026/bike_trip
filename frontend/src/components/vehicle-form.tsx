import { useState } from 'react';

import { Button } from '@/components/button';
import { ChoiceField } from '@/components/choice-field';
import { DateField } from '@/components/date-field';
import { ErrorText } from '@/components/error-text';
import { FormScroll } from '@/components/form-scroll';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { formatNumber, parseWholeNumber, toDateString } from '@/format';
import { CATALOG, DEFAULT_INTERVALS } from '@/vehicle-catalog';
import type { NewVehicle, Vehicle, VehicleType } from '@/vehicles';

type Props = {
  /** The vehicle to edit. Leave out to add a new one. */
  vehicle?: Vehicle;
  onSave: (details: NewVehicle) => Promise<void>;
  onDelete?: () => void;
};

function inRange(value: number | null, min: number, max: number): value is number {
  return value !== null && value >= min && value <= max;
}

export function VehicleForm({ vehicle, onSave, onDelete }: Props) {
  const [type, setType] = useState<VehicleType>(vehicle?.vehicle_type ?? 'bike');
  const [brand, setBrand] = useState(vehicle?.brand ?? '');
  const [model, setModel] = useState(vehicle?.model ?? '');
  const [year, setYear] = useState(vehicle?.year?.toString() ?? '');
  const [registration, setRegistration] = useState(vehicle?.registration_number ?? '');
  const [km, setKm] = useState(vehicle?.current_km.toString() ?? '');
  const [everyKm, setEveryKm] = useState(
    String(vehicle?.service_every_km ?? DEFAULT_INTERVALS.bike.km),
  );
  const [everyDays, setEveryDays] = useState(
    String(vehicle?.service_every_days ?? DEFAULT_INTERVALS.bike.days),
  );
  const [knowsService, setKnowsService] = useState<'yes' | 'no'>('no');
  const [serviceDate, setServiceDate] = useState(() => toDateString(new Date()));
  const [serviceKm, setServiceKm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  function changeType(next: VehicleType) {
    if (next === type) return;
    setType(next);
    setBrand('');
    setModel('');
    if (!vehicle) {
      setEveryKm(String(DEFAULT_INTERVALS[next].km));
      setEveryDays(String(DEFAULT_INTERVALS[next].days));
    }
  }

  function changeBrand(next: string) {
    if (next !== brand) setModel('');
    setBrand(next);
  }

  async function submit() {
    if (saving) return;
    const kmValue = parseWholeNumber(km);
    const everyKmValue = parseWholeNumber(everyKm);
    const everyDaysValue = parseWholeNumber(everyDays);
    const yearValue = year.trim() ? parseWholeNumber(year) : null;
    const serviceKmValue = parseWholeNumber(serviceKm);
    const addService = !vehicle && knowsService === 'yes';

    const found: Record<string, string> = {};
    if (!brand) found.brand = 'Choose a brand.';
    if (!model) found.model = 'Choose a model.';
    if (year.trim() && !inRange(yearValue, 1900, new Date().getFullYear() + 1)) {
      found.year = 'Enter a year, such as 2023.';
    }
    if (!inRange(kmValue, 0, 2_000_000)) found.km = 'Enter the km on the odometer.';
    if (!inRange(everyKmValue, 500, 100_000)) found.everyKm = 'Enter 500 to 1,00,000 km.';
    if (!inRange(everyDaysValue, 15, 1825)) found.everyDays = 'Enter 15 to 1,825 days.';
    if (addService && !inRange(serviceKmValue, 0, kmValue ?? 2_000_000)) {
      found.serviceKm =
        serviceKmValue !== null && kmValue !== null
          ? `Can't be more than the current ${formatNumber(kmValue)} km.`
          : 'Enter the km at the last service.';
    }
    setErrors(found);
    setError(Object.keys(found).length > 0 ? 'Check the details marked in red.' : undefined);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSave({
        vehicle_type: type,
        brand,
        model,
        year: yearValue,
        registration_number: registration.trim() || null,
        current_km: kmValue!,
        service_every_km: everyKmValue!,
        service_every_days: everyDaysValue!,
        ...(addService && { last_service: { service_date: serviceDate, km: serviceKmValue! } }),
      });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <FormScroll>
      <ChoiceField
        label="Vehicle type"
        value={type}
        options={[
          { value: 'bike', label: 'Bike' },
          { value: 'car', label: 'Car' },
        ]}
        onChange={changeType}
      />
      <SelectField
        label="Brand"
        value={brand}
        options={Object.keys(CATALOG[type])}
        error={errors.brand}
        onChange={changeBrand}
      />
      {brand !== '' && (
        <SelectField
          label="Model"
          value={model}
          options={CATALOG[type][brand] ?? []}
          error={errors.model}
          onChange={setModel}
        />
      )}
      <TextField
        label="Current km"
        value={km}
        onChangeText={setKm}
        keyboardType="number-pad"
        placeholder="As shown on the odometer"
        error={errors.km}
      />
      {!vehicle && (
        <ChoiceField
          label="Do you know when it was last serviced?"
          value={knowsService}
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'Not sure' },
          ]}
          onChange={setKnowsService}
        />
      )}
      {!vehicle && knowsService === 'yes' && (
        <>
          <DateField label="Last service date" value={serviceDate} onChange={setServiceDate} />
          <TextField
            label="Km at last service"
            value={serviceKm}
            onChangeText={setServiceKm}
            keyboardType="number-pad"
            error={errors.serviceKm}
          />
        </>
      )}
      <TextField
        label="Service every (km)"
        value={everyKm}
        onChangeText={setEveryKm}
        keyboardType="number-pad"
        error={errors.everyKm}
      />
      <TextField
        label="Or every (days)"
        value={everyDays}
        onChangeText={setEveryDays}
        keyboardType="number-pad"
        hint="Check your owner's manual for the right numbers."
        error={errors.everyDays}
      />
      <TextField
        label="Year (optional)"
        value={year}
        onChangeText={setYear}
        keyboardType="number-pad"
        maxLength={4}
        error={errors.year}
      />
      <TextField
        label="Registration number (optional)"
        value={registration}
        onChangeText={setRegistration}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={15}
        placeholder="TS09AB1234"
      />
      <ErrorText>{error}</ErrorText>
      <Button title={vehicle ? 'Save' : 'Add vehicle'} onPress={submit} loading={saving} />
      {onDelete && <Button title="Delete vehicle" variant="danger" onPress={onDelete} />}
    </FormScroll>
  );
}
