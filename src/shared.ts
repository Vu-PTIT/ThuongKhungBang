import { Color, Matrix4, Vector2, Texture } from 'three'
export const colorKeys=['ink','stone','moss','fog','gold','light','water','sky','cloud','accent'] as const
type ColorKey=typeof colorKeys[number]
export type Uniforms= Record<ColorKey,{value:Color}> & Record<'time'|'aspect'|'quality'|'wind'|'energy'|'flare'|'mist'|'gild'|'phase'|'clouds'|'scattering'|'flow'|'night'|'chaos'|'abyss'|'pulse'|'density'|'size'|'explore',{value:number}> & {sunDepth:{value:Texture},sunProjection:{value:Matrix4},relief:{value:Texture},tip:{value:Vector2},noiseMap:{value:Texture},field:{value:Texture}}
