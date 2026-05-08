
# MatchCandidate


## Properties

Name | Type
------------ | -------------
`creatorId` | string
`rank` | number
`score` | number
`scoreBreakdown` | [MatchCandidateScoreBreakdown](MatchCandidateScoreBreakdown.md)
`gmvEstimateRange` | [MatchCandidateGmvEstimateRange](MatchCandidateGmvEstimateRange.md)
`rationale` | string

## Example

```typescript
import type { MatchCandidate } from ''

// TODO: Update the object below with actual values
const example = {
  "creatorId": null,
  "rank": null,
  "score": null,
  "scoreBreakdown": null,
  "gmvEstimateRange": null,
  "rationale": null,
} satisfies MatchCandidate

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as MatchCandidate
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


