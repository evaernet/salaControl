import type { Gravedad } from '@/types/paciente';

import { colors } from './theme';

export const GRAVEDADES: Record<Gravedad, { label: string; color: string }> = {
  estable: { label: 'Estable', color: colors.success },
  vigilar: { label: 'Vigilar', color: colors.accent },
  inestable: { label: 'Inestable', color: colors.danger },
};

export const GRAVEDADES_LISTA: Gravedad[] = ['estable', 'vigilar', 'inestable'];
