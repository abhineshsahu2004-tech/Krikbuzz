// A constrained language for the simulator's eight possible events.
// The provider can choose wording, never supply names, scores or the dismissal method.
const rules={
 'Dot ball':/^BATTER (?:faces a dot ball|scores no runs|does not score|plays a dot ball|gets no run|takes no run)[.!]$/,
 '1 run':/^BATTER (?:gets|takes|scores|scored|adds|picks up) (?:one run|a single)[.!]$/,
 '2 runs':/^BATTER (?:gets|takes|scores|scored|adds|picks up) two runs[.!]$/,
 '4 runs':/^BATTER (?:(?:hits|hit|strikes) (?:a )?four|(?:scores|scored|adds|gets) four runs)[.!]$/,
 '6 runs':/^BATTER (?:(?:hits|hit|strikes) (?:a )?six|(?:scores|scored|adds|gets) six runs)[.!]$/,
 Wicket:/^BATTER (?:is out|is dismissed|loses (?:his|their) wicket)[.!]$/,
 Wide:/^(?:The ball (?:is|was) a wide|Wide(?: ball)?(?:[,!.] [Oo]ne extra)?)[.!]$/,
 'No ball':/^(?:The ball (?:is|was) a no ball|No ball(?:[,!.] [Oo]ne extra)?)[.!]$/
}
export const events=Object.keys(rules)
export function validated(input){
 const out={}
 for(const event of events){
  let value=input?.[event]
  if(typeof value!=='string'||value.length>80||/[\r\n]/.test(value))continue
  value=value.trim()
  if(rules[event].test(value))out[event]=value
 }
 return out
}
export const instruction='Write exactly one factual cricket line for each listed outcome. Output only a JSON object using the exact keys. Use the literal word BATTER. Use this controlled grammar, choosing a word from each slash-separated option. End each line with a period or exclamation mark. Dot ball: BATTER faces a dot ball. 1 run: BATTER takes/scores one run. 2 runs: BATTER takes/scores two runs. 4 runs: BATTER hits a four. 6 runs: BATTER hits a six. Wicket: BATTER is dismissed/out. Wide: Wide, one extra. No ball: No ball, one extra. No other details.'
