import { Redirect } from 'expo-router';
import { useApp } from '../state/AppContext';

export default function Index() {
  const { settings } = useApp();
  return <Redirect href={settings.onboarded ? '/(tabs)' : '/onboarding'} />;
}
