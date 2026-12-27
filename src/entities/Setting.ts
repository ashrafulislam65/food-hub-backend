import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("settings")
export class Setting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "int", default: 60 })
  deliveryInsideDhaka: number;

  @Column({ type: "int", default: 120 })
  deliveryOutsideDhaka: number;

  @Column({ type: "text", nullable: true })
  phone: string | null;
}