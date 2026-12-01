import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/auth/RoleGuard';
import { opcionesEncabezado } from '@/constants/navegacion';

// Pantallas de la sala que comparten médico y enfermero.
export default function SalaLayout() {
  return (
    <RoleGuard roles={['medico', 'enfermero']}>
      <Stack screenOptions={opcionesEncabezado}>
        <Stack.Screen name="internar" options={{ title: 'Internar paciente' }} />
        <Stack.Screen name="paciente/[id]" options={{ title: 'Paciente' }} />
        <Stack.Screen name="editar" options={{ title: 'Editar paciente' }} />
        <Stack.Screen name="evolucion" options={{ title: 'Nueva evolución' }} />
        <Stack.Screen name="buscar" options={{ title: 'Buscar paciente' }} />
        <Stack.Screen name="pase" options={{ title: 'Pase de guardia' }} />
        <Stack.Screen name="avisos" options={{ title: 'Avisos' }} />
      </Stack>
    </RoleGuard>
  );
}
