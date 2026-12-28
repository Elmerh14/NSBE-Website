import { Button } from '@nsbe/ui/components/button';
import { Link } from 'react-router';

type HeroActionProps = {
  text: string;
  /** An https link, or a page on this site like /contact. */
  link: string;
};

export function HeroAction({ text, link }: HeroActionProps) {
  return (
    <Button asChild size="xl" variant="secondary">
      {link.startsWith('/') ? (
        <Link to={link}>{text}</Link>
      ) : (
        <a href={link} target="_blank" rel="noopener noreferrer">
          {text}
        </a>
      )}
    </Button>
  );
}
