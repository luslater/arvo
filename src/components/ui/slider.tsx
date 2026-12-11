"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface SliderProps {
    value: number[]
    min?: number
    max?: number
    step?: number
    onValueChange?: (value: number[]) => void
    className?: string
    ariaLabel?: string
}

const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
    ({ value, min = 0, max = 100, step = 1, onValueChange, className, ariaLabel }, ref) => {
        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            onValueChange?.([Number(e.target.value)])
        }

        const rawPct = max === min ? 0 : ((value[0] - min) / (max - min)) * 100
        const percentage = Math.max(0, Math.min(100, rawPct))

        return (
            <div className={cn("relative flex items-center w-full h-9", className)}>
                <div className="relative w-full h-[4px] rounded-full bg-[var(--arvo-slider-track)] overflow-hidden">
                    <div
                        className="absolute h-full bg-[var(--arvo-primary)] rounded-full"
                        style={{ width: `${percentage}%` }}
                    />
                </div>
                <input
                    ref={ref}
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={value[0]}
                    aria-label={ariaLabel}
                    onChange={handleChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    style={{ margin: 0 }}
                />
                {/* Polegar branco 22px com borda petróleo 2px */}
                <div
                    role="slider"
                    aria-valuenow={value[0]}
                    aria-valuemin={min}
                    aria-valuemax={max}
                    className="absolute w-[22px] h-[22px] rounded-full bg-[var(--arvo-surface)] border-2 border-[var(--arvo-primary)] shadow-[var(--arvo-shadow-thumb)] pointer-events-none"
                    style={{ left: `calc(${percentage}% - 11px)` }}
                />
            </div>
        )
    }
)
Slider.displayName = "Slider"

export { Slider }
