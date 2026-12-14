import { ExternalLink } from '../ui/ExternalLink';
import { FONT_AUTHOR, FONT_LICENSE, FONTIN_PAGE, TOOLKIT_REPO } from './links';

/** Whose content the site shows, and the licences of the code and the fonts it uses. */
export function LegalScreen() {
  return (
    <article className="legal">
      <h1>Legal</h1>

      <section>
        <h2>Path of Exile 2 content</h2>
        <p>
          The game data and art this site shows (the passive tree, gems, items, their names, text and images) belong to
          Grinding Gear Games. They are read from the game's own patch server when the site is built; none of them is in
          the toolkit's source. This site is a fan project: it is not affiliated with or endorsed by Grinding Gear Games.
        </p>
      </section>

      <section>
        <h2>Fonts</h2>
        <p>
          The tooltips are set in Fontin and Fontin SmallCaps, the typefaces of the game's interface, by Jos Buivenga (
          <ExternalLink href={FONT_AUTHOR}>exljbris</ExternalLink>). They are free for personal and commercial use under
          the <ExternalLink href={FONT_LICENSE}>exljbris Free Font License Agreement</ExternalLink>, which allows embedding
          them in a web page with a link to their author. They remain the intellectual property of Jos Buivenga; the
          toolkit's packages do not ship them. <ExternalLink href={FONTIN_PAGE}>Fontin at exljbris</ExternalLink>.
        </p>
      </section>

      <section>
        <h2>The toolkit</h2>
        <p>
          The code of poe2-toolkit, this site included, is open source under the MIT licence:{' '}
          <ExternalLink href={TOOLKIT_REPO}>poe2-toolkit on GitHub</ExternalLink>. It ships code only, no game data and no
          fonts.
        </p>
      </section>
    </article>
  );
}
