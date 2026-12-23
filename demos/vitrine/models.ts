// Same shapes as the Angular application: src/app/core/models.
export interface Contact { phone_number: string; mail: string; github: string; linkedin: string }
export interface Link { text: string; link: string }
export interface Member {
  id: string; slug: string; firstName: string; lastName: string; job: string; avatar: string; presentation: string; location: string;
  contact: Contact; skills: string[]; projects: string[]; supplementary_link: Link[];
}
export type BlockType = 'title' | 'text' | 'image' | 'gif' | 'video';
export interface ProjectBlock { type: BlockType; toc_title: string; content: string }
export interface Project {
  id: string; title: string; description: string; cover: string; stack: string[]; ownerId: string;
  supplementary_link: Link[]; blocks: ProjectBlock[];
}
export interface Data { members: Member[]; projects: Project[] }
