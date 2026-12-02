import { GeneratorInterface2D } from "./Generators/GeneratorInterface2D";
import { GeneratorOption } from "./Generators/GeneratorOption";
import { RendererInterface } from "./Renderers/RendererInterface";

export interface Control<T extends HTMLElement = HTMLElement> {
	element: T;
	label: string | null;
	group: string;
	output?: HTMLOutputElement;
}

export interface ControlAwareInterface {
	getControls(): Control[];
}

export function isControlAwareInterface(o: any): o is ControlAwareInterface {
	return o && typeof o.getControls === "function";
}

export class InfoControl implements Control<HTMLOutputElement> {
	public element: HTMLOutputElement = document.createElement("output");

	constructor(
		public group: string,
		public label: string | null,
	) {}

	public setValue(value: string) {
		this.element.value = value;
	}
}

export function makeButtonControl(
	group: string,
	label: string | null,
	text: string,
	onClick: (e: MouseEvent) => void,
): Control<HTMLButtonElement> {
	const button = document.createElement("button");
	button.innerText = text;

	button.addEventListener("click", onClick);

	return {
		element: button,
		label,
		group,
	};
}

export function makeInputControl(
	group: string,
	label: string | null,
	type: string,
	value: string | number,
	onAlter: (val: string) => void,
	attributes?: Partial<HTMLInputElement>,
): Control<HTMLInputElement> {
	const controlElm = document.createElement("input");

	if (attributes) {
		Object.assign(controlElm, attributes);
	}

	controlElm.type = type;
	controlElm.value = `${value}`;

	let timeout: ReturnType<typeof setTimeout>;
	const handler = () => {
		clearTimeout(timeout);
		timeout = setTimeout(() => {
			onAlter(controlElm.value);
		}, 50);
	};
	controlElm.addEventListener("change", handler);
	controlElm.addEventListener("keyup", handler);
	controlElm.addEventListener("input", handler);

	return {
		label,
		group,
		element: controlElm,
	};
}

export class ControlsRenderer {
	private shapeControlElm = document.createElement("select");

	private pendingOptionChanges = new Set<() => void>();

	private pendingOptionInputs = new Set<HTMLInputElement>();

	private optionInputs = new Map<
		string,
		{ input: HTMLInputElement; output?: HTMLOutputElement }
	>();

	constructor(
		private container: HTMLElement,
		shapes: string[],
		selectedShape: string,
		onShapeChange: (shape: string) => void,
	) {
		for (const name of shapes) {
			const option = document.createElement("option");
			option.value = name;
			option.innerText = name;
			this.shapeControlElm.appendChild(option);
		}
		this.shapeControlElm.value = selectedShape;
		this.shapeControlElm.addEventListener("change", () => {
			for (const flush of this.pendingOptionChanges) {
				flush();
			}
			onShapeChange(this.shapeControlElm.value);
			this.shapeControlElm.focus();
		});
	}

	public render(generator: GeneratorInterface2D, renderer: RendererInterface) {
		this.container.innerHTML = "";
		this.optionInputs.clear();

		const controlGroups: { [key: string]: Control[] } = {
			Shape: [{ element: this.shapeControlElm, label: "Shape", group: "Shape" }],
		};

		const generatorControls = generator
			.getOptions()
			.map((option) => this.makeOptionControl(option));
		const rendererControls = isControlAwareInterface(renderer) ? renderer.getControls() : [];
		for (const c of [...generatorControls, ...rendererControls]) {
			if (!controlGroups[c.group]) {
				controlGroups[c.group] = [];
			}

			controlGroups[c.group].push(c);
		}

		for (const group in controlGroups) {
			if (!controlGroups.hasOwnProperty(group)) {
				continue;
			}

			const groupElm = document.createElement("fieldset");
			const legend = document.createElement("legend");
			legend.innerText = group;
			groupElm.appendChild(legend);

			for (const c of controlGroups[group]) {
				const labelElm = document.createElement("label");
				groupElm.appendChild(labelElm);

				if (c.label) {
					labelElm.innerText = c.label;
				}

				labelElm.appendChild(c.element);
				if (c.output) labelElm.appendChild(c.output);
			}

			this.container.appendChild(groupElm);
		}
	}

	private makeOptionControl(option: GeneratorOption): Control {
		if (option.type === "choice") {
			const select = document.createElement("select");
			for (const value of option.choices) {
				const choice = document.createElement("option");
				choice.value = value;
				choice.innerText = value;
				select.appendChild(choice);
			}
			select.value = option.value;
			select.addEventListener("change", () => option.onChange(select.value));
			return { element: select, group: option.group, label: option.label };
		}

		const input = document.createElement("input");
		input.type = option.control === "slider" ? "range" : "number";
		if (option.min !== undefined) input.min = String(option.min);
		if (option.max !== undefined) input.max = String(option.max);
		if (option.step !== undefined) input.step = String(option.step);
		input.value = String(option.value);
		input.setAttribute("aria-label", option.label);
		const output = option.showValue ? document.createElement("output") : undefined;
		if (output) output.value = this.formatOptionValue(option.value);
		this.optionInputs.set(option.id, { input, output });

		let timeout: ReturnType<typeof setTimeout>;
		const flush = () => {
			clearTimeout(timeout);
			this.pendingOptionChanges.delete(flush);
			this.pendingOptionInputs.delete(input);
			if (input.value !== "" && input.validity.valid) {
				option.onChange(Number(input.value));
			}
		};
		const handler = () => {
			if (output) output.value = this.formatOptionValue(Number(input.value));
			clearTimeout(timeout);
			this.pendingOptionChanges.add(flush);
			this.pendingOptionInputs.add(input);
			timeout = setTimeout(flush, 50);
		};
		input.addEventListener("change", handler);
		input.addEventListener("keyup", handler);
		input.addEventListener("input", handler);
		return { element: input, group: option.group, label: option.label, output };
	}

	public updateOptions(generator: GeneratorInterface2D): void {
		for (const option of generator.getOptions()) {
			if (option.type !== "number") continue;
			const control = this.optionInputs.get(option.id);
			if (!control) continue;
			if (option.min !== undefined) control.input.min = String(option.min);
			if (option.max !== undefined) control.input.max = String(option.max);
			if (option.step !== undefined) control.input.step = String(option.step);
			if (
				control.input !== document.activeElement &&
				!this.pendingOptionInputs.has(control.input)
			) {
				control.input.value = String(option.value);
				if (control.output) control.output.value = this.formatOptionValue(option.value);
			}
		}
	}

	private formatOptionValue(value: number): string {
		return String(Math.round(value * 100) / 100);
	}
}
