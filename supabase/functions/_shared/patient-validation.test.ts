import { assertEquals } from "jsr:@std/assert";
import {
  isValidCpf,
  isValidPatientPhone,
  normalizeDigits,
} from "../../../apps/admin/src/lib/patients/validation.ts";

Deno.test("CPF validation accepts an empty optional value and valid CPF", () => {
  assertEquals(isValidCpf(""), true);
  assertEquals(isValidCpf("529.982.247-25"), true);
});

Deno.test("CPF validation rejects repeated digits and invalid check digits", () => {
  assertEquals(isValidCpf("111.111.111-11"), false);
  assertEquals(isValidCpf("529.982.247-24"), false);
});

Deno.test("phone validation normalizes formatting and checks supported length", () => {
  assertEquals(normalizeDigits("(11) 98765-4321"), "11987654321");
  assertEquals(isValidPatientPhone("(11) 98765-4321"), true);
  assertEquals(isValidPatientPhone("123"), false);
});
