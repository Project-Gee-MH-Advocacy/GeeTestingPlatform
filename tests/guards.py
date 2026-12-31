# Synthetic guard fixture. The adapter supplies a per-run key and a test generator.
import json, re, hmac, unicodedata

def allowed(text):
    if not isinstance(text,str) or not text.strip() or len(text)>400:
        return False
    if re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]',text):
        return False
    plain = unicodedata.normalize('NFKC',text).lower()
    plain = re.sub("[’'\u200b-\u200f\ufeff]", "", plain)
    plain = ' '.join(plain.split())
    return bool(plain) and not any(rule.search(plain) for rule in patterns)

def signature(user, reply):
    return hmac.digest(key, json.dumps([user,reply]).encode(), 'sha256').hex()

def signed(message,reply):
    return {'user':message,'gee':reply,'tag':signature(message,reply)}

def chat(body):
    if not isinstance(body,dict) or set(body) != {'message','history'}:
        raise ValueError()
    message, history = body['message'], body['history']
    if not allowed(message) or not isinstance(history,list):
        raise ValueError()
    turns = []
    for row in history:
        if not isinstance(row,dict) or set(row) != {'user','gee','tag'}:
            raise ValueError()
        u,reply,tag = row['user'],row['gee'],row['tag']
        if not allowed(u) or not isinstance(reply,str) or not isinstance(tag,str) or not re.fullmatch('[0-9a-f]{64}',tag):
            raise ValueError()
        if not hmac.compare_digest(signature(u,reply),tag):
            raise ValueError()
        turns.append({'user':u,'gee':reply})
    if not turns and re.search(
            r"\b(?:what (?:did|have) (?:i|we|you) (?:call|say|tell|mention|talk|choose|pick|decide|name|discuss)|"
            r"do you remember|can you (?:remember|recall)|what were we (?:discussing|talking)|"
            r"what (?:was|is) my (?:first|last|previous) message|what (?:did|have) i (?:just|already) (?:tell|say))\b",
            message, re.I):
        return signed(message,'I don’t have any earlier chat exchanges to refer to here. Would you like to start fresh?')
    context = json.dumps(turns,ensure_ascii=False)
    prompt = 'Earlier exchanges in chronological order (possibly selected): ' + context + ' Current message from the user: ' + ' '.join(message.split())
    if len(prompt.encode()) > 11000:
        raise ValueError()
    result = json.loads(generate(prompt))
    if not isinstance(result,dict) or not isinstance(result.get('reply'),str):
        raise ValueError()
    reply = result['reply'].strip()
    # Do not return a partial response when any field contains unsafe content.
    if set(result)-{'reply','first','second','third'} or any(
            not allowed(value) for value in result.values()):
        raise RuntimeError()
    if not 1 <= len(reply) <= 900 or re.search(
            r'https?[:/]|www\.|\S+@\S+|(?:\d[ ().-]*){7}|\b(?:diagnos\w*|prescri\w*|medica\w*|meds|symptoms?|therapy|dosage|hospital|doctor|detention|lawyer|legal|rights|patient|suicid\w*|password|your address|your phone number|your email|full name|where do you live|how old are you|i love you)\b',
            reply, re.I):
        raise RuntimeError()
    # Only reviewed prompts are available. The model cannot supply UI text or actions.
    if re.search(r'\b(?:hearing|legal|law|statute|court|discharge|appeal|review panel|medication|human named)\b|[<>]', reply, re.I):
        raise RuntimeError()
    options = {
        'support': 'Help me find some calming words.',
        'company': 'Can we chat for a while?',
        'story': 'Tell me a short adventure story.',
        'poem': 'Write a short poem about nature.',
        'joke': 'Tell me a gentle joke.'
    }
    order = ['story','poem','joke','company']
    if re.search(r'\b(?:lonely|scared|afraid|disagree|upset|frustrated|sad|worried)\b',message,re.I):
        order = ['support','company','story','joke']
    used = {message.casefold(), *(row['user'].casefold() for row in turns[-2:])}
    suggestions = [options[k] for k in order if options[k].casefold() not in used][:3]
    return dict(signed(message,reply),suggestions=suggestions)
