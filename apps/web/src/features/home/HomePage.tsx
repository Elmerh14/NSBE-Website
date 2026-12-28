import { SITE_NAME } from '../layout/site';
import { HeroSection } from './HeroSection';

// Still to come: mission, upcoming events, sponsors strip.
export function HomePage() {
  return (
    <>
      <title>{SITE_NAME}</title>
      <HeroSection />
    </>
  );
}
