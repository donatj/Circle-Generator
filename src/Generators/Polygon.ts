import { EventEmitter } from "../EventEmitter";
import { Bounds, GeneratorInterface2D } from "./GeneratorInterface2D";
import { GeneratorOption } from "./GeneratorOption";

interface PolygonState {
	sides: number;
	sideLength: number;
	rotation: number;
}

export class Polygon implements GeneratorInterface2D {
	public readonly changeEmitter = new EventEmitter<PolygonState>();

	private size = 0;
	private apothem = 0;
	private anglePerSide = 0;

	constructor(
		private sides: number,
		private sideLength: number,
		private rotation: number,
	) {
		this.updateGeometry();
	}

	private updateGeometry(): void {
		this.anglePerSide = (2 * Math.PI) / this.sides;
		this.apothem = this.sideLength / (2 * Math.tan(Math.PI / this.sides));
		this.size = Math.ceil(this.sideLength / Math.sin(Math.PI / this.sides));
	}

	private triggerChange(): void {
		this.updateGeometry();
		this.changeEmitter.trigger({
			sides: this.sides,
			sideLength: this.sideLength,
			rotation: this.rotation,
		});
	}

	public getOptions(): GeneratorOption[] {
		return [
			{
				id: "sides",
				type: "number",
				control: "slider",
				group: "Shape",
				label: "Sides",
				value: this.sides,
				min: 3,
				max: 64,
				step: 1,
				showValue: true,
				onChange: (value) => {
					this.sides = value;
					const maxRotation = 360 / value;
					if (this.rotation > maxRotation) this.rotation %= maxRotation;
					this.triggerChange();
				},
			},
			{
				id: "sideLength",
				type: "number",
				control: "input",
				group: "Shape",
				label: "Side length",
				value: this.sideLength,
				min: 1,
				step: 1,
				onChange: (value) => {
					this.sideLength = value;
					this.triggerChange();
				},
			},
			{
				id: "rotation",
				type: "number",
				control: "slider",
				group: "Shape",
				label: "Rotation (degrees)",
				value: this.rotation,
				min: 0,
				max: 360 / this.sides,
				step: "any",
				showValue: true,
				onChange: (value) => {
					this.rotation = value;
					this.triggerChange();
				},
			},
		];
	}

	public getBounds(): Bounds {
		return { minX: 0, maxX: this.size, minY: 0, maxY: this.size };
	}

	private contains(x: number, y: number): boolean {
		const dx = x + 0.5 - this.size / 2;
		const dy = y + 0.5 - this.size / 2;
		const angle = Math.atan2(dy, dx) - ((this.rotation - 90) * Math.PI) / 180;
		const sector = ((angle % this.anglePerSide) + this.anglePerSide) % this.anglePerSide;
		const distance = Math.hypot(dx, dy) * Math.cos(sector - this.anglePerSide / 2);
		return distance <= this.apothem + 1e-9;
	}

	public isFilled(x: number, y: number): boolean {
		// A tiny polygon can miss every cell center.
		if (this.size === 2 && this.sideLength === 1) {
			return x === 0 && y === 0;
		}

		return (
			this.contains(x, y) &&
			!(
				this.contains(x + 1, y) &&
				this.contains(x - 1, y) &&
				this.contains(x, y + 1) &&
				this.contains(x, y - 1) &&
				this.contains(x + 1, y + 1) &&
				this.contains(x + 1, y - 1) &&
				this.contains(x - 1, y - 1) &&
				this.contains(x - 1, y + 1)
			)
		);
	}

	public getDescription(): string {
		return `Polygon-${this.sides}-${this.sideLength}-${this.rotation}`;
	}
}
