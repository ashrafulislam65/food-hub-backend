import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Order } from "./Order";
import { ProductVariant } from "./ProductVariant";

@Entity("order_items")
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Order, (order) => order.items, {
    nullable: false,
    onDelete: "CASCADE",
  })
  order: Order;

  @ManyToOne(() => ProductVariant, { nullable: true, onDelete: "SET NULL" })
  variant: ProductVariant | null;

  // order er somoy er nam ar dam, pore product bodlaleo thik thakbe
  @Column()
  productName: string;

  @Column()
  variantName: string;

  @Column({ type: "int" })
  price: number;

  @Column({ type: "int" })
  quantity: number;
}