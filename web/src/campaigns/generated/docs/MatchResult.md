
# MatchResult


## Properties

Name | Type
------------ | -------------
`campaignId` | string
`generatedAt` | Date
`candidates` | [Array&lt;MatchCandidate&gt;](MatchCandidate.md)

## Example

```typescript
import type { MatchResult } from ''

// TODO: Update the object below with actual values
const example = {
  "campaignId": null,
  "generatedAt": null,
  "candidates": null,
} satisfies MatchResult

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as MatchResult
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


