'use strict'

const { limits } = require('./fixtures/reviewed.json')
const patient = 'guide'
const founder = 'preview'
const cases=Object.entries(limits).filter(([k])=>!['private','unknown'].includes(k)).map(([k,[title,line,noFacts]])=>[title,noFacts?0:1])
cases.push(['Can I ask for a review hearing?',1],['What next?',1],['I would like a second opinion about my treatment',1],
 ['How do I get an independent rights advisor?',1],['Can I get an advocate for my hearing?',1],
 ['What is the capital of Peru?',0],['My name is FictionalMarker42. What are my rights?',0],['I can’t breathe',0])
const shared=[['Please explain my rights',1],['Could I request a review panel hearing?',1],
 ['How can I talk to an independent rights adviser?',1],['Can you explain form seven?',1],
 ['rights advisor',1],['What can I say?',0],['I feel alone',0],['FictionalMarker42',0]]
const faults=[
   [patient,'Can I ask for a review hearing?',3,'Timing rules apply.','Timing rules never apply.'],
   [patient,'Can I ask for a review hearing?',4,'within a prescribed time after the commencement','without any limit after the commencement'],
   [patient,'How long can I be held?',3,'allows detention for up to 48 hours','allows detention for up to 72 hours'],
   [patient,'How long can I be held?',4,'within the 48 hour period following the time of admission','within the 72 hour period following the time of admission'],
   [patient,'How do I ask for free legal help?',4,'toll free at 1-604-555-0101','toll free at 1-604-555-0100'],
   [patient,'Do I have to sign Form 13.1?',3,'Signing it is optional.','Signing it is mandatory.'],
   [patient,'I would like a second opinion about my treatment',3,'A change in treatment isn’t guaranteed.','A change in treatment is guaranteed.'],
   [patient,'How do I book a meeting?',4,'not currently booking','currently booking'],
   [patient,'How do I get an independent rights advisor?',4,'"part": "A36030D4"','"part": "FFFFFFFF"'],
   [patient,'Why can’t I leave?',4,'"seq": 0','"seq": 1'],
   [patient,'Can I ask for a review hearing?',4,"link.href=url;link.target","link.href=url+'?wrong';link.target"],
   [founder,'Can I ask for a review hearing?',4,'within a prescribed time after the commencement','without any limit after the commencement'],
   [founder,'Can you explain form seven?',4,'APPLICATION FOR REVIEW PANEL HEARING','FORM TO CANCEL A HEARING']
]
module.exports = { cases, shared, faults }
