
# SubscriptionState


## Properties

Name | Type
------------ | -------------
`planCode` | string
`status` | string
`currentPeriodEnd` | Date
`cancelAtPeriodEnd` | boolean
`last4` | string

## Example

```typescript
import type { SubscriptionState } from ''

// TODO: Update the object below with actual values
const example = {
  "planCode": null,
  "status": null,
  "currentPeriodEnd": null,
  "cancelAtPeriodEnd": null,
  "last4": null,
} satisfies SubscriptionState

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as SubscriptionState
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


