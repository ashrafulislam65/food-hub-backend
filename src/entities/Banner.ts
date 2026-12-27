import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("banners")
export class Banner {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  image: string;

  @Column({ type: "text", nullable: true })
  link: string | null;

  @Column({ type: "int", default: 0 })
  sortOrder: number;

  @Column({ default: true })
  isActive: boolean;
  @Column({ default: "main" })
  position: string; // main = slider, side = fixed
}