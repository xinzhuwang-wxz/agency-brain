
# ScanResult


## Properties

Name | Type
------------ | -------------
`docId` | string
`scannedAt` | Date
`model` | string
`clauses` | [Array&lt;RiskClause&gt;](RiskClause.md)
`overallRisk` | string

## Example

```typescript
import type { ScanResult } from ''

// TODO: Update the object below with actual values
const example = {
  "docId": null,
  "scannedAt": null,
  "model": null,
  "clauses": null,
  "overallRisk": null,
} satisfies ScanResult

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as ScanResult
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


