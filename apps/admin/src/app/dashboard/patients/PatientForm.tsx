"use client";

import { FormEvent, useState } from "react";
import { isValidCpf, isValidPatientPhone, normalizeDigits } from "@/lib/patients/validation";
import type { PatientFormValues, ProfessionalOption } from "@/lib/patients/types";

type PatientFormProps = {
  initialValues: PatientFormValues;
  professionals: ProfessionalOption[];
  busy: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: PatientFormValues) => Promise<void>;
};

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-[#d8e3df] bg-white px-3 text-sm outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10";
const labelClass = "block text-sm font-medium text-[#294a43]";

export default function PatientForm({
  initialValues,
  professionals,
  busy,
  submitLabel,
  onCancel,
  onSubmit,
}: PatientFormProps) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState("");

  function setField<K extends keyof PatientFormValues>(
    field: K,
    value: PatientFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!isValidPatientPhone(values.phone)) {
      setError("Informe um telefone válido com DDI e DDD quando necessário.");
      return;
    }
    if (values.emergency_contact_phone && !isValidPatientPhone(values.emergency_contact_phone)) {
      setError("Informe um telefone válido para o contato de emergência.");
      return;
    }
    if (!values.full_name.trim()) {
      setError("Informe o nome completo do paciente.");
      return;
    }
    if (!isValidCpf(values.cpf)) {
      setError("O CPF informado é inválido.");
      return;
    }

    const details = values.care_type === "particular"
      ? {
          ...values,
          insurance_name: "",
          insurance_card_number: "",
        }
      : values;
    await onSubmit({
      ...details,
      phone: normalizeDigits(values.phone),
      emergency_contact_phone: normalizeDigits(values.emergency_contact_phone),
      cpf: normalizeDigits(values.cpf),
      full_name: values.full_name.trim(),
    });
  }

  return (
    <form className="space-y-7" onSubmit={handleSubmit}>
      <section>
        <h2 className="text-base font-semibold">Dados do paciente</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>
            Nome completo *
            <input
              required
              maxLength={200}
              autoComplete="name"
              value={values.full_name}
              onChange={(event) => setField("full_name", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            CPF
            <input
              inputMode="numeric"
              autoComplete="off"
              maxLength={14}
              value={values.cpf}
              onChange={(event) => setField("cpf", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Data de nascimento
            <input
              type="date"
              value={values.birth_date}
              onChange={(event) => setField("birth_date", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Telefone / WhatsApp *
            <input
              required
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={values.phone}
              onChange={(event) => setField("phone", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            E-mail
            <input
              type="email"
              autoComplete="email"
              maxLength={320}
              value={values.email}
              onChange={(event) => setField("email", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Endereço
            <input
              autoComplete="street-address"
              maxLength={500}
              value={values.address}
              onChange={(event) => setField("address", event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section>
        <h2 className="text-base font-semibold">Contato de emergência</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Nome do contato
            <input
              maxLength={200}
              value={values.emergency_contact_name}
              onChange={(event) => setField("emergency_contact_name", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Telefone do contato
            <input
              type="tel"
              inputMode="tel"
              maxLength={20}
              value={values.emergency_contact_phone}
              onChange={(event) => setField("emergency_contact_phone", event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
      </section>

      <section>
        <h2 className="text-base font-semibold">Acompanhamento</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Tipo de atendimento
            <select
              value={values.care_type}
              onChange={(event) => setField(
                "care_type",
                event.target.value === "convenio" ? "convenio" : "particular",
              )}
              className={inputClass}
            >
              <option value="particular">Particular</option>
              <option value="convenio">Convênio</option>
            </select>
          </label>
          <label className={labelClass}>
            Profissional responsável
            <select
              value={values.responsible_membership_id}
              onChange={(event) => setField("responsible_membership_id", event.target.value)}
              className={inputClass}
            >
              <option value="">Não definido</option>
              {values.responsible_membership_id &&
                !professionals.some((professional) =>
                  professional.membership_id === values.responsible_membership_id
                ) && (
                  <option value={values.responsible_membership_id}>
                    Profissional atual indisponível
                  </option>
                )}
              {professionals.map((professional) => (
                <option key={professional.membership_id} value={professional.membership_id}>
                  {professional.email}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Data de início
            <input
              type="date"
              value={values.start_date}
              onChange={(event) => setField("start_date", event.target.value)}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Plano contratado
            <input
              maxLength={200}
              value={values.contracted_plan_name}
              onChange={(event) => setField("contracted_plan_name", event.target.value)}
              className={inputClass}
            />
          </label>
        </div>
        {values.care_type === "convenio" && (
          <div className="mt-4 grid gap-4 rounded-xl bg-[#f4f7f6] p-4 sm:grid-cols-2">
            <label className={labelClass}>
              Nome do convênio
              <input
                maxLength={200}
                value={values.insurance_name}
                onChange={(event) => setField("insurance_name", event.target.value)}
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Número da carteirinha
              <input
                maxLength={100}
                value={values.insurance_card_number}
                onChange={(event) => setField("insurance_card_number", event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
        )}
        <label className={`${labelClass} mt-4 block`}>
          Observações administrativas
          <textarea
            rows={3}
            maxLength={1000}
            value={values.administrative_notes}
            onChange={(event) => setField("administrative_notes", event.target.value)}
            className="mt-2 w-full rounded-xl border border-[#d8e3df] bg-white p-3 text-sm outline-none transition focus:border-[#1d6b5b] focus:ring-4 focus:ring-[#1d6b5b]/10"
          />
        </label>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-xl border border-[#d8e3df] px-5 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          disabled={busy}
          type="submit"
          className="h-11 rounded-xl bg-[#1d5c4f] px-5 text-sm font-semibold text-white transition hover:bg-[#17493f] disabled:opacity-60"
        >
          {busy ? "Salvando..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
