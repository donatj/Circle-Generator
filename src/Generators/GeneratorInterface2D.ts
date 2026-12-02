import { EventEmitter } from "../EventEmitter";
import { GeneratorOption } from "./GeneratorOption";

export type Bounds = {
	minX: number;
	maxX: number;

	minY: number;
	maxY: number;
};

export interface GeneratorInterface2D {
	readonly changeEmitter: EventEmitter<any | void>;

	getOptions(): GeneratorOption[];

	isFilled(x: number, y: number): boolean;
	getBounds(): Bounds;

	getDescription(): string;
}
