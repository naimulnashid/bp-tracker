import { z } from 'zod';
import { armUsedValues, medicineDoseValues, symptomValues } from './enum-values';

export const ArmUsedSchema = z.enum(armUsedValues);
export const MedicineDoseSchema = z.enum(medicineDoseValues);
export const SymptomSchema = z.enum(symptomValues);
