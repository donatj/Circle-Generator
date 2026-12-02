import { GeneratorOption } from "./GeneratorOption";
import { Oval, OvalModes } from "./Oval";

export class Circle extends Oval {
	constructor(diameter: number, mode: OvalModes) {
		super(diameter, diameter, mode);
	}

	public getOptions(): GeneratorOption[] {
		return [
			{
				id: "diameter",
				type: "number",
				control: "input",
				group: "Shape",
				label: "Diameter",
				value: this.width,
				step: 1,
				onChange: (value) => this.setDimensions(value, value),
			},
			this.getModeOption(),
		];
	}

	public getDescription(): string {
		return `Circle-${this.width}x${this.height}-${this.mode}`;
	}
}
