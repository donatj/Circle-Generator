interface GeneratorOptionBase {
	id: string;
	group: string;
	label: string;
}

interface NumberOption extends GeneratorOptionBase {
	type: "number";
	value: number;
	step?: number | "any";
	showValue?: boolean;
	onChange: (value: number) => void;
}

export type GeneratorOption =
	| (NumberOption & { control: "input"; min?: number; max?: number })
	| (NumberOption & { control: "slider"; min: number; max: number })
	| (GeneratorOptionBase & {
			type: "choice";
			control: "select";
			value: string;
			choices: readonly string[];
			onChange: (value: string) => void;
	  });
