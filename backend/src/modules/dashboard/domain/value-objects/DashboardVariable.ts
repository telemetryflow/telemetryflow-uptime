import { DomainError } from "@/shared/errors";
/**
 * Variable Types
 */
export enum VariableType {
  QUERY = "query",
  CUSTOM = "custom",
  CONSTANT = "constant",
  INTERVAL = "interval",
  DATASOURCE = "datasource",
  TEXTBOX = "textbox",
}

/**
 * Variable Props
 */
export interface DashboardVariableProps {
  name: string;
  label?: string;
  type: VariableType;
  description?: string;
  query?: string;
  options?: string[];
  defaultValue?: string;
  multi?: boolean;
  includeAll?: boolean;
  allValue?: string;
  refresh?: "never" | "on_load" | "on_time_change";
  hide?: boolean;
}

export class DashboardVariable {
  private constructor(
    private readonly name: string,
    private readonly label: string | undefined,
    private readonly type: VariableType,
    private readonly description: string | undefined,
    private readonly query: string | undefined,
    private readonly options: string[],
    private readonly defaultValue: string | undefined,
    private readonly multi: boolean,
    private readonly includeAll: boolean,
    private readonly allValue: string | undefined,
    private readonly refresh: "never" | "on_load" | "on_time_change",
    private readonly hide: boolean,
  ) {}

  static create(props: DashboardVariableProps): DashboardVariable {
    if (!props.name) {
      throw new DomainError("Variable name is required", "VARIABLE_NAME_IS_REQUIRED");
    }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(props.name)) {
      throw new DomainError("Variable name must be a valid identifier", "VARIABLE_NAME_MUST_BE_A_VALID_IDENTIFIER");
    }

    return new DashboardVariable(
      props.name,
      props.label,
      props.type || VariableType.CUSTOM,
      props.description,
      props.query,
      props.options || [],
      props.defaultValue,
      props.multi || false,
      props.includeAll || false,
      props.allValue,
      props.refresh || "never",
      props.hide || false,
    );
  }

  static fromJSON(json: DashboardVariableProps): DashboardVariable {
    return DashboardVariable.create(json);
  }

  toJSON(): DashboardVariableProps {
    return {
      name: this.name,
      label: this.label,
      type: this.type,
      description: this.description,
      query: this.query,
      options: this.options,
      defaultValue: this.defaultValue,
      multi: this.multi,
      includeAll: this.includeAll,
      allValue: this.allValue,
      refresh: this.refresh,
      hide: this.hide,
    };
  }

  getName(): string {
    return this.name;
  }

  getLabel(): string | undefined {
    return this.label;
  }

  getType(): VariableType {
    return this.type;
  }

  getDescription(): string | undefined {
    return this.description;
  }

  getQuery(): string | undefined {
    return this.query;
  }

  getOptions(): string[] {
    return [...this.options];
  }

  getDefaultValue(): string | undefined {
    return this.defaultValue;
  }

  isMulti(): boolean {
    return this.multi;
  }

  doesIncludeAll(): boolean {
    return this.includeAll;
  }

  getAllValue(): string | undefined {
    return this.allValue;
  }

  getRefresh(): "never" | "on_load" | "on_time_change" {
    return this.refresh;
  }

  isHidden(): boolean {
    return this.hide;
  }
}
