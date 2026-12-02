import { GeneratorInterface2D, Bounds } from "./GeneratorInterface2D";
import { GeneratorOption } from "./GeneratorOption";
import { distance } from "../Math";
import { EventEmitter } from "../EventEmitter";
import { NeverError } from "../Errors";

export enum OvalModes {
	thick = "thick",
	thin = "thin",
	filled = "filled",
}

function filled(x: number, y: number, radius: number, ratio: number): boolean {
	return distance(x, y, ratio) <= radius;
}

function fatfilled(x: number, y: number, radius: number, ratio: number): boolean {
	return (
		filled(x, y, radius, ratio) &&
		!(
			filled(x + 1, y, radius, ratio) &&
			filled(x - 1, y, radius, ratio) &&
			filled(x, y + 1, radius, ratio) &&
			filled(x, y - 1, radius, ratio) &&
			filled(x + 1, y + 1, radius, ratio) &&
			filled(x + 1, y - 1, radius, ratio) &&
			filled(x - 1, y - 1, radius, ratio) &&
			filled(x - 1, y + 1, radius, ratio)
		)
	);
}

function thinfilled(x: number, y: number, radius: number, ratio: number): boolean {
	return (
		filled(x, y, radius, ratio) &&
		!(
			filled(x + 1, y, radius, ratio) &&
			filled(x - 1, y, radius, ratio) &&
			filled(x, y + 1, radius, ratio) &&
			filled(x, y - 1, radius, ratio)
		)
	);
}

export interface OvalState {
	mode: OvalModes;
	width: number;
	height: number;
}

export class Oval implements GeneratorInterface2D {
	public readonly changeEmitter = new EventEmitter<OvalState>();

	constructor(
		protected width: number,
		protected height: number,
		protected mode: OvalModes,
	) {}

	protected setDimensions(width: number, height: number): void {
		this.width = width;
		this.height = height;
		this.triggerChange();
	}

	private triggerChange(): void {
		this.changeEmitter.trigger({ mode: this.mode, width: this.width, height: this.height });
	}

	protected getModeOption(): GeneratorOption {
		return {
			id: "mode",
			type: "choice",
			control: "select",
			group: "Render",
			label: "border",
			value: this.mode,
			choices: Object.values(OvalModes),
			onChange: (value) => {
				if (Object.values<string>(OvalModes).includes(value)) {
					this.mode = value as OvalModes;
					this.triggerChange();
				}
			},
		};
	}

	public getOptions(): GeneratorOption[] {
		return [
			{
				id: "width",
				type: "number",
				control: "input",
				group: "Shape",
				label: "Width",
				value: this.width,
				step: 1,
				onChange: (value) => this.setDimensions(value, this.height),
			},
			{
				id: "height",
				type: "number",
				control: "input",
				group: "Shape",
				label: "Height",
				value: this.height,
				step: 1,
				onChange: (value) => this.setDimensions(this.width, value),
			},
			this.getModeOption(),
		];
	}

	public getBounds(): Bounds {
		return {
			minX: 0,
			maxX: this.width,

			minY: 0,
			maxY: this.height,
		};
	}

	public isFilled(x: number, y: number): boolean {
		const bounds = this.getBounds();

		x = -0.5 * (bounds.maxX - 2 * (x + 0.5));
		y = -0.5 * (bounds.maxY - 2 * (y + 0.5));

		switch (this.mode) {
			case OvalModes.thick: {
				return fatfilled(x, y, bounds.maxX / 2, bounds.maxX / bounds.maxY);
			}
			case OvalModes.thin: {
				return thinfilled(x, y, bounds.maxX / 2, bounds.maxX / bounds.maxY);
			}
			case OvalModes.filled: {
				return filled(x, y, bounds.maxX / 2, bounds.maxX / bounds.maxY);
			}
			default: {
				throw new NeverError(this.mode);
			}
		}
	}

	public getDescription(): string {
		return `Oval-${this.width}x${this.height}-${this.mode}`;
	}
}
