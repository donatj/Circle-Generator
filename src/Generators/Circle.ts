import { Control, makeInputControl } from "../Controller";
import { Oval, OvalModes } from "./Oval";

export class Circle extends Oval {
	private diameterControl: Control<HTMLInputElement>;

	constructor(diameter: number, mode: OvalModes) {
		super(diameter, diameter, mode);
		this.diameterControl = makeInputControl(
			"Shape",
			"Diameter",
			"number",
			diameter,
			(value) => {
				const size = parseInt(value, 10);
				this.setDimensions(size, size);
			},
		);
	}

	public getControls(): Control[] {
		return [this.diameterControl, this.getModeControl()];
	}

	public getDescription(): string {
		return `Circle-${this.width}x${this.height}-${this.mode}`;
	}
}
