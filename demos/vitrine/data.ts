// An invented team and invented projects, in the shape of assets/api/members.json and projects.json.
import type { Lang } from '../_kit/types';
import type { BlockType, Data, Member, Project, ProjectBlock } from './models';
import { slugify } from './site';

type Pair = [fr: string, en: string];
/** A block in short form: its type and its content (a title, a sentence or a file). */
type Raw = [type: BlockType, content: Pair | string];

const MEMBERS: { first: string; last: string; job: Pair; text: Pair; place: string; skills: string[]; projects: string[] }[] = [
  {
    first: 'Maïa', last: 'Quillon', place: 'Brumeval', job: ['Développement front-end', 'Front-end development'],
    text: ['J’aime les interfaces calmes, où chaque écran répond à une seule question.', 'I like quiet interfaces, where each screen answers a single question.'],
    skills: ['Angular', 'TypeScript', 'Tailwind', 'SVG'], projects: ['herbier', 'trame'],
  },
  {
    first: 'Téo', last: 'Varangue', place: 'Port-Lisière', job: ['Développement back-end', 'Back-end development'],
    text: ['Je range des données et je dessine les routes qui les servent.', 'I sort data and design the routes that serve it.'],
    skills: ['Java', 'Python', 'SQL', 'API REST'], projects: ['maree', 'cadran'],
  },
  {
    first: 'Lior', last: 'Besset', place: 'Val-d’Ombrelle', job: ['Design et intégration', 'Design and markup'],
    text: ['Je passe du croquis au composant, avec un détour par le papier.', 'From sketch to component, with a detour through paper.'],
    skills: ['CSS', 'Angular', 'Figma', 'Illustration'], projects: ['bivouac', 'portee'],
  },
];

interface Source { id: string; title: Pair; text: Pair; stack: string[]; blocks: Raw[] }

const PROJECTS: Source[] = [
  {
    id: 'herbier', title: ['Herbier de poche', 'Pocket herbarium'], stack: ['Angular', 'TypeScript', 'Tailwind'],
    text: ['Un carnet pour noter les plantes croisées en balade, avec leur dessin et la saison.', 'A notebook for the plants met on a walk, with a drawing and the season.'],
    blocks: [
      ['title', ['Le point de départ', 'Where it started']],
      ['text', ['Les notes finissaient sur des tickets de caisse. Il fallait un endroit unique, rapide à remplir dehors, lisible au retour.', 'Notes ended up on till receipts. We wanted one place, quick to fill in outside and easy to read back home.']],
      ['image', 'herbier-planche.svg'],
      ['title', ['La fiche d’une plante', 'A plant record']],
      ['text', ['Une fiche tient en quatre champs : nom, lieu, saison, dessin. Le reste est facultatif et se complète plus tard.', 'A record holds four fields: name, place, season, drawing. The rest is optional and can wait.']],
      ['gif', 'herbier-croissance.gif'],
      ['title', ['En vidéo', 'On video']],
      ['video', 'herbier-balade.mp4'],
    ],
  },
  {
    id: 'trame', title: ['Trame', 'Weft'], stack: ['TypeScript', 'SVG'],
    text: ['Un générateur de motifs de tissage à partir de deux couleurs et d’un rythme.', 'A weaving pattern generator, from two colours and a rhythm.'],
    blocks: [
      ['title', ['L’idée', 'The idea']],
      ['text', ['Un motif de tissage est une grille : chaque case dit quel fil passe dessus. Le programme dessine la grille en SVG.', 'A weave is a grid: each cell says which thread goes on top. The program draws the grid in SVG.']],
      ['image', 'trame-echantillon.svg'],
      ['title', ['Le rythme', 'The rhythm']],
      ['gif', 'trame-navette.gif'],
      ['text', ['Changer le rythme redessine tout le métier, sans recharger la page.', 'Changing the rhythm redraws the whole loom without reloading the page.']],
    ],
  },
  {
    id: 'maree', title: ['Marée basse', 'Low tide'], stack: ['Python', 'SQL', 'Angular'],
    text: ['Les horaires de marée d’une côte imaginaire et les heures où la pêche à pied est possible.', 'Tide times of an imaginary coast, and the hours when you can walk out on the sand.'],
    blocks: [
      ['title', ['Le calcul', 'The calculation']],
      ['text', ['Deux hautes mers par jour, décalées d’environ cinquante minutes : la courbe se déduit d’une table de départ.', 'Two high tides a day, shifting by about fifty minutes: the curve follows from a starting table.']],
      ['gif', 'maree-houle.gif'],
      ['title', ['La fenêtre de sortie', 'The window to go out']],
      ['text', ['L’application garde les heures où la mer est sous un seuil choisi.', 'The application keeps the hours when the sea is below a chosen level.']],
      ['image', 'maree-estran.svg'],
    ],
  },
  {
    id: 'cadran', title: ['Cadran', 'Sundial'], stack: ['Java', 'API REST'],
    text: ['Un service qui répartit les tâches d’une petite équipe sur la semaine.', 'A service that spreads the tasks of a small team over the week.'],
    blocks: [
      ['title', ['Une seule règle', 'A single rule']],
      ['text', ['Personne ne reçoit deux fois de suite la même corvée. La règle est écrite une fois, dans le service.', 'Nobody gets the same chore twice in a row. The rule is written once, in the service.']],
      ['image', 'cadran-semaine.svg'],
      ['title', ['L’aiguille', 'The hand']],
      ['gif', 'cadran-aiguille.gif'],
    ],
  },
  {
    id: 'bivouac', title: ['Bivouac', 'Bivouac'], stack: ['Angular', 'Figma'],
    text: ['Préparer une randonnée de deux jours : le sac, les étapes, la nuit.', 'Plan a two-day hike: the bag, the stages, the night.'],
    blocks: [
      ['title', ['Le sac', 'The bag']],
      ['text', ['Chaque objet a un poids. La liste additionne et signale quand le total dépasse ce que l’on a décidé de porter.', 'Every item has a weight. The list adds up and warns when the total exceeds what you chose to carry.']],
      ['image', 'bivouac-camp.svg'],
      ['title', ['La nuit', 'The night']],
      ['video', 'bivouac-etoiles.mp4'],
      ['text', ['Les étapes se règlent sur l’heure du coucher du soleil.', 'Stages are set around sunset.']],
    ],
  },
  {
    id: 'portee', title: ['Petite portée', 'Little stave'], stack: ['TypeScript', 'CSS'],
    text: ['Des exercices de lecture de notes, cinq minutes à la fois.', 'Note reading drills, five minutes at a time.'],
    blocks: [
      ['title', ['L’exercice', 'The drill']],
      ['text', ['Une note apparaît sur la portée, on la nomme, la suivante arrive.', 'A note appears on the stave, you name it, the next one comes.']],
      ['gif', 'portee-notes.gif'],
      ['title', ['Le rythme de travail', 'Pacing']],
      ['image', 'portee-clef.svg'],
    ],
  },
];

const ascii = (text: string) => slugify(text.normalize('NFD').replace(/\p{Diacritic}|’/gu, ''));

export function data(lang: Lang): Data {
  const i = lang === 'fr' ? 0 : 1;
  const file = (name: string) => `assets/${name.endsWith('.mp4') ? 'videos' : name.endsWith('.gif') ? 'gifs' : 'images'}/${name}`;
  const members: Member[] = MEMBERS.map((m, index) => {
    const handle = ascii(`${m.first} ${m.last}`);
    return {
      id: String(index + 1),
      firstName: m.first,
      lastName: m.last,
      slug: handle,
      job: m.job[i],
      avatar: `assets/images/${handle}.svg`,
      presentation: m.text[i],
      location: m.place,
      contact: { phone_number: `+33 1 99 00 0${index + 1} 0${index + 1}`, mail: `${handle.split('-')[0]}@example.org`, github: `github.example.org/${handle}`, linkedin: `linkedin.example.org/${handle}` },
      skills: m.skills,
      projects: m.projects,
      supplementary_link: [{ text: 'CV PDF', link: `https://example.org/${handle}/cv.pdf` }, { text: 'Certifications', link: `https://example.org/${handle}/certifications` }],
    };
  });
  const projects: Project[] = PROJECTS.map((p) => {
    const blocks: ProjectBlock[] = p.blocks.map(([type, raw]) => {
      const content = typeof raw === 'string' ? file(raw) : raw[i];
      return { type, toc_title: type === 'title' ? content : '', content };
    });
    return {
      id: p.id,
      title: p.title[i],
      description: p.text[i],
      cover: `assets/images/${p.id}.svg`,
      stack: p.stack,
      ownerId: members.find((m) => m.projects.includes(p.id))!.id,
      supplementary_link: [{ text: 'GitHub', link: `https://example.org/code/${p.id}` }, { text: lang === 'fr' ? 'Démo en ligne' : 'Live demo', link: `https://example.org/${p.id}` }],
      blocks,
    };
  });
  return { members, projects };
}
