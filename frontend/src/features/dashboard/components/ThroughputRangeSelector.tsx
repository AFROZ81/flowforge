import { useCallback } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type RangeOption = { label: string; value: number };

interface ThroughputRangeSelectorProps {
    value: number;
    options: ReadonlyArray<RangeOption>;
    onChange?: (days: number) => void;
}

/**
 * Real dropdown select for the throughput lookback window. Picking a range
 * refetches the dashboard snapshot with the matching `days` query parameter,
 * so the chart (and every other section) describes the same span.
 */
export default function ThroughputRangeSelector({
    value,
    options,
    onChange,
}: ThroughputRangeSelectorProps) {
    const selected = options.find((option) => option.value === value);

    const handleChange = useCallback(
        (next: string | null) => {
            if (next === null) return;
            onChange?.(Number(next));
        },
        [onChange]
    );

    return (
        <Select value={String(value)} onValueChange={handleChange}>
            <SelectTrigger className="w-fit size-sm">
                <SelectValue placeholder="Range">
                    {selected ? selected.label : "Range"}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                {options.map((option) => (
                    <SelectItem key={option.value} value={String(option.value)}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
