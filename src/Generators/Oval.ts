import { GeneratorInterface2D, Bounds } from "./GeneratorInterface2D";
import { ControlAwareInterface, makeInputControl, Control } from "../Controller";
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

export class Oval implements GeneratorInterface2D, ControlAwareInterface {
	private modeControlElm = document.createElement("select");

	public readonly changeEmitter = new EventEmitter<OvalState>();

	private widthControl: Control<HTMLInputElement>;
	private heightControl: Control<HTMLInputElement>;

	constructor(
		protected width: number,
		protected height: number,
		protected mode: OvalModes,
	) {
		for (const item of Object.keys(OvalModes)) {
			const option = document.createElement("option");
			option.innerText = item;
			this.modeControlElm.appendChild(option);
			option.selected = item === this.mode;
		}

		this.modeControlElm.addEventListener("change", () => {
			this.mode = this.modeControlElm.value as OvalModes;
			this.triggerChange();
		});

		this.widthControl = makeInputControl("Shape", "Width", "number", this.width, (value) => {
			this.setDimensions(parseInt(value, 10), this.height);
		});
		this.heightControl = makeInputControl("Shape", "Height", "number", this.height, (value) => {
			this.setDimensions(this.width, parseInt(value, 10));
		});
	}

	protected setDimensions(width: number, height: number): void {
		this.width = width;
		this.height = height;
		this.triggerChange();
	}

	private triggerChange(): void {
		this.changeEmitter.trigger({ mode: this.mode, width: this.width, height: this.height });
	}

	protected getModeControl(): Control {
		return { element: this.modeControlElm, label: "border", group: "Render" };
	}

	public getControls(): Control[] {
		return [this.widthControl, this.heightControl, this.getModeControl()];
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
